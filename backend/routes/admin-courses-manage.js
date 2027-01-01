/**
 * 管理员 · 课程发布管理接口
 *
 * 需求（2027-01-01）：课程的所有内容，管理员都要能进行修改、发布等。
 *
 * 状态机：
 *   draft ──publish──▶ published ──unpublish──▶ draft
 *     │                     │  ▲
 *     └──schedule──▶ scheduled┘  └──schedule(unpublish)──▶ scheduled
 *   published ──archive──▶ archived ──restore──▶ published
 *
 * 能力：
 *   · 发布状态机流转（含校验前置条件）
 *   · 定时发布 / 定时下架（服务端按时间自动生效）
 *   · 发布前检查（内容完备度，error 级阻断发布）
 *   · 发布历史审计
 *   · 预览模式（管理员看未发布内容）
 *   · 课程元信息任意修改（标题/简介/封面/定价/门槛/排序…）
 *   · 课时级发布控制
 */

import { Router } from 'express';
import { pool } from '../db/pool.js';
import { authRequired } from '../middleware/auth.js';
import { adminRequired } from '../middleware/admin.js';

const r = Router();
r.use(authRequired, adminRequired);

const VALID_STATUS = ['draft', 'scheduled', 'published', 'archived'];
const PLAN_LEVEL = { free: 0, standard: 1, flagship: 2 };

async function logAction(req, action, courseId, fromStatus, toStatus, detail) {
  try {
    await pool.query(
      `INSERT INTO course_publish_log
         (course_id, action, from_status, to_status, detail, operator, ip_address)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [courseId, action, fromStatus || null, toStatus || null,
       JSON.stringify(detail || {}), req.user.email, req.ip]);
  } catch (e) {
    console.error('[course-publish] 审计写入失败（不影响操作）:', e.message);
  }
}

// ══════════════════════════════════════════════════════════
// 1. 课程列表（含发布状态）
// ══════════════════════════════════════════════════════════

/**
 * GET /api/admin/courses/manage
 * 后台课程管理列表：发布状态 + 内容完备度 + 定时任务
 */
r.get('/manage', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.id, c.slug, c.title, c.subtitle, c.icon, c.cover_url, c.category, c.level,
              c.min_plan, c.price, c.is_public, c.is_published, c.sort_order,
              c.publish_status, c.publish_at, c.unpublish_at, c.published_at, c.archived_at,
              c.publish_note, c.preview_enabled,
              c.lessons_count, c.created_at, c.updated_at,
              (SELECT COUNT(*)::int FROM course_lessons l
                WHERE l.course_id = c.id AND l.is_published = TRUE) AS lessons_total,
              (SELECT COUNT(*)::int FROM course_lessons l
                JOIN course_lesson_contents cc ON cc.lesson_id = l.id
                WHERE l.course_id = c.id AND l.is_published = TRUE) AS lessons_with_content,
              (SELECT COUNT(*)::int FROM course_lessons l
                WHERE l.course_id = c.id AND l.is_published = TRUE
                  AND NOT EXISTS (SELECT 1 FROM course_lesson_contents cc WHERE cc.lesson_id = l.id)
              ) AS lessons_missing_content,
              (SELECT COUNT(*)::int FROM enrollments e
                WHERE e.course_id = c.id AND e.status <> 'dropped') AS students,
              (SELECT MIN(sc.run_at) FROM course_publish_schedule sc
                WHERE sc.course_id = c.id AND sc.executed_at IS NULL AND sc.canceled_at IS NULL
              ) AS next_scheduled_at,
              (SELECT sc.action FROM course_publish_schedule sc
                WHERE sc.course_id = c.id AND sc.executed_at IS NULL AND sc.canceled_at IS NULL
                ORDER BY sc.run_at ASC LIMIT 1) AS next_scheduled_action,
              -- 课程标签：市场页卡片与筛选都读它，必须能在后台改
              (SELECT COALESCE(ARRAY_AGG(t.tag ORDER BY t.sort_order, t.tag), '{}')
                 FROM course_tags t WHERE t.course_id = c.id) AS tags
         FROM courses c
        ORDER BY c.sort_order ASC, c.created_at DESC`);

    res.json({
      ok: true,
      items: rows.map(c => ({
        id: c.id, slug: c.slug, title: c.title, subtitle: c.subtitle,
        icon: c.icon, cover_url: c.cover_url, category: c.category, level: c.level,
        min_plan: c.min_plan, price: c.price,
        isPublic: c.is_public, isPublished: c.is_published,
        publishStatus: c.publish_status,
        publishAt: c.publish_at, unpublishAt: c.unpublish_at,
        publishedAt: c.published_at, archivedAt: c.archived_at,
        publishNote: c.publish_note, previewEnabled: c.preview_enabled,
        sortOrder: c.sort_order,
        lessonsTotal: c.lessons_total,
        lessonsWithContent: c.lessons_with_content,
        lessonsMissingContent: c.lessons_missing_content,
        contentRate: c.lessons_total > 0
          ? Math.round(c.lessons_with_content / c.lessons_total * 100) : 0,
        students: c.students,
        tags: c.tags || [],
        nextScheduledAt: c.next_scheduled_at,
        nextScheduledAction: c.next_scheduled_action,
        createdAt: c.created_at, updatedAt: c.updated_at,
      })),
    });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 2. 发布前检查
// ══════════════════════════════════════════════════════════

/**
 * GET /api/admin/courses/manage/:id/checks
 * 发布前检查项 —— error 级会阻断发布
 */
r.get('/manage/:id/checks', async (req, res, next) => {
  try {
    const checks = await runChecks(req.params.id);
    res.json({
      ok: true,
      checks,
      canPublish: !checks.some(c => c.severity === 'error' && !c.passed),
    });
  } catch (e) { next(e); }
});

/**
 * 执行发布前检查
 * @returns {Array<{key,label,passed,message,severity}>}
 */
async function runChecks(courseId) {
  const { rows: c } = await pool.query(
    `SELECT id, title, subtitle, description, cover_url, min_plan, price,
            publish_status, lessons_count
       FROM courses WHERE id=$1`, [courseId]);
  const course = c[0];
  if (!course) throw Object.assign(new Error('课程不存在'), { status: 404 });

  const { rows: ls } = await pool.query(
    `SELECT l.id, l.title, l.is_published,
            cc.lesson_id AS has_content,
            cc.content_body IS NOT NULL AND cc.content_body <> '' AS has_body,
            cc.content_json
       FROM course_lessons l
       LEFT JOIN course_lesson_contents cc ON cc.lesson_id = l.id
      WHERE l.course_id = $1 AND l.is_published = TRUE`, [courseId]);

  const missing = ls.filter(l => !l.has_content);
  const emptyBody = ls.filter(l => l.has_content && !l.has_body &&
    l.content_json && Object.keys(l.content_json).length === 0);

  const checks = [
    {
      key: 'has_lessons', label: '至少有一个课时',
      passed: ls.length > 0,
      message: ls.length > 0 ? `${ls.length} 个课时` : '尚未添加任何课时，无法发布',
      severity: 'error',
    },
    {
      key: 'content_complete', label: '所有课时都有内容',
      passed: missing.length === 0,
      message: missing.length === 0
        ? '全部课时已填内容'
        : `${missing.length} 个课时还没有内容：${missing.slice(0, 3).map(l => l.title).join('、')}${missing.length > 3 ? ' 等' : ''}`,
      severity: missing.length === ls.length && ls.length > 0 ? 'error' : 'warning',
    },
    {
      key: 'title_desc', label: '标题与简介完整',
      passed: !!(course.title && course.title.trim()) && !!(course.description && course.description.trim()),
      message: (course.title && course.description) ? '已填写' : '缺少标题或课程简介',
      severity: 'warning',
    },
    {
      key: 'cover', label: '已设置封面图',
      passed: !!course.cover_url,
      message: course.cover_url ? '已设置' : '未设置封面（市场卡片会显示占位图）',
      severity: 'warning',
    },
    {
      key: 'price_valid', label: '定价合理',
      passed: course.price >= 0 && (course.price === 0 || course.price >= 1),
      message: course.price === 0 ? '免费课程' : `¥${course.price}`,
      severity: 'warning',
    },
  ];

  // 落库检查结果（便于后台展示与追溯）
  try {
    await pool.query(`DELETE FROM course_publish_checks WHERE course_id=$1`, [courseId]);
    for (const ck of checks) {
      await pool.query(
        `INSERT INTO course_publish_checks (course_id, check_key, passed, message, severity)
         VALUES ($1,$2,$3,$4,$5)`,
        [courseId, ck.key, ck.passed, ck.message, ck.severity]);
    }
  } catch (e) {
    console.error('[course-publish] 检查结果落库失败:', e.message);
  }

  return checks;
}

// ══════════════════════════════════════════════════════════
// 3. 状态机操作
// ══════════════════════════════════════════════════════════

/**
 * POST /api/admin/courses/manage/:id/publish
 * body: { action, publishAt, unpublishAt, note, force }
 *   action: publish | unpublish | schedule | unschedule | archive | restore | draft
 */
r.post('/manage/:id/publish', async (req, res, next) => {
  try {
    const { action, publishAt, unpublishAt, note, force = false } = req.body || {};
    const allowed = ['publish', 'unpublish', 'schedule', 'unschedule', 'archive', 'restore', 'draft'];
    if (!allowed.includes(action)) {
      return res.status(400).json({ error: `不支持的操作：${action}`, allowed });
    }

    const { rows: c } = await pool.query(
      `SELECT id, slug, title, publish_status, is_published, is_public FROM courses WHERE id=$1`,
      [req.params.id]);
    const course = c[0];
    if (!course) return res.status(404).json({ error: '课程不存在' });

    const from = course.publish_status;
    let to = from;
    let extra = {};

    if (action === 'publish') {
      // 发布前置检查
      const checks = await runChecks(course.id);
      const blocking = checks.filter(x => x.severity === 'error' && !x.passed);
      if (blocking.length && !force) {
        return res.status(400).json({
          error: '发布前检查未通过',
          code: 'CHECKS_FAILED',
          checks,
          blocking: blocking.map(x => x.message),
          hint: '补齐后可发布，或加 force=true 强制发布',
        });
      }

      await pool.query(
        `UPDATE courses
            SET publish_status='published', is_published=TRUE, published_at=COALESCE(published_at, NOW()),
                publish_at=NULL, unpublish_at=NULL, publish_note=$2, updated_at=NOW()
          WHERE id=$1`, [course.id, note || null]);
      to = 'published';

    } else if (action === 'unpublish') {
      await pool.query(
        `UPDATE courses
            SET publish_status='draft', is_published=FALSE, publish_at=NULL,
                unpublish_at=NULL, publish_note=$2, updated_at=NOW()
          WHERE id=$1`, [course.id, note || null]);
      // 取消待执行的定时任务
      await pool.query(
        `UPDATE course_publish_schedule SET canceled_at=NOW()
          WHERE course_id=$1 AND executed_at IS NULL AND canceled_at IS NULL`, [course.id]);
      to = 'draft';

    } else if (action === 'schedule') {
      // 定时发布或定时下架
      const at = action === 'schedule'
        ? (publishAt || unpublishAt)
        : unpublishAt;
      if (!at) {
        return res.status(400).json({ error: '缺少定时时间（publishAt / unpublishAt）' });
      }
      const when = new Date(at);
      if (isNaN(when.getTime())) {
        return res.status(400).json({ error: '时间格式不合法' });
      }
      if (when.getTime() <= Date.now()) {
        return res.status(400).json({ error: '定时时间必须晚于当前时间' });
      }

      const schedAction = publishAt ? 'publish' : 'unpublish';
      await pool.query(
        `INSERT INTO course_publish_schedule (course_id, action, run_at, created_by)
         VALUES ($1,$2,$3,$4)`, [course.id, schedAction, when, req.user.email]);

      await pool.query(
        `UPDATE courses
            SET publish_status='scheduled',
                publish_at = CASE WHEN $2::timestamptz IS NOT NULL THEN $2 ELSE publish_at END,
                unpublish_at = CASE WHEN $3::timestamptz IS NOT NULL THEN $3 ELSE unpublish_at END,
                publish_note=$4, updated_at=NOW()
          WHERE id=$1`,
        [course.id, publishAt || null, unpublishAt || null, note || null]);
      to = 'scheduled';
      extra = { runAt: when, action: schedAction };

    } else if (action === 'unschedule') {
      const { rowCount } = await pool.query(
        `UPDATE course_publish_schedule SET canceled_at=NOW()
          WHERE course_id=$1 AND executed_at IS NULL AND canceled_at IS NULL`, [course.id]);
      await pool.query(
        `UPDATE courses SET publish_at=NULL, unpublish_at=NULL,
                publish_status = CASE WHEN is_published THEN 'published' ELSE 'draft' END,
                updated_at=NOW()
          WHERE id=$1`, [course.id]);
      to = course.is_published ? 'published' : 'draft';
      extra = { canceled: rowCount };

    } else if (action === 'archive') {
      await pool.query(
        `UPDATE courses SET publish_status='archived', is_published=FALSE,
                archived_at=NOW(), publish_at=NULL, unpublish_at=NULL,
                publish_note=$2, updated_at=NOW()
          WHERE id=$1`, [course.id, note || null]);
      await pool.query(
        `UPDATE course_publish_schedule SET canceled_at=NOW()
          WHERE course_id=$1 AND executed_at IS NULL AND canceled_at IS NULL`, [course.id]);
      to = 'archived';

    } else if (action === 'restore') {
      await pool.query(
        `UPDATE courses SET publish_status='published', is_published=TRUE,
                archived_at=NULL, publish_note=$2, updated_at=NOW()
          WHERE id=$1`, [course.id, note || null]);
      to = 'published';

    } else if (action === 'draft') {
      await pool.query(
        `UPDATE courses SET publish_status='draft', is_published=FALSE,
                publish_at=NULL, unpublish_at=NULL, publish_note=$2, updated_at=NOW()
          WHERE id=$1`, [course.id, note || null]);
      to = 'draft';
    }

    await logAction(req, action, course.id, from, to, { note, ...extra });

    const { rows: after } = await pool.query(
      `SELECT publish_status, is_published, publish_at, unpublish_at, published_at, publish_note
         FROM courses WHERE id=$1`, [course.id]);

    res.json({
      ok: true,
      action,
      from, to,
      course: {
        id: course.id, slug: course.slug, title: course.title,
        publishStatus: after[0].publish_status,
        isPublished: after[0].is_published,
        publishAt: after[0].publish_at,
        unpublishAt: after[0].unpublish_at,
        publishedAt: after[0].published_at,
        publishNote: after[0].publish_note,
      },
    });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 4. 课程元信息修改
// ══════════════════════════════════════════════════════════

/**
 * PUT /api/admin/courses/manage/:id
 * 修改课程任意元信息（标题/副标题/简介/封面/分类/难度/门槛/定价/排序/公开性/图标/预览）
 */
r.put('/manage/:id', async (req, res, next) => {
  try {
    const b = req.body || {};
    const { rows: c } = await pool.query(
      `SELECT * FROM courses WHERE id=$1`, [req.params.id]);
    const cur = c[0];
    if (!cur) return res.status(404).json({ error: '课程不存在' });

    const VALID_CATEGORIES = ['course', 'topic', 'practice', 'scenario'];
    const VALID_LEVELS = ['beginner', 'intermediate', 'advanced'];

    if (b.category && !VALID_CATEGORIES.includes(b.category)) {
      return res.status(400).json({ error: `分类须为：${VALID_CATEGORIES.join(' / ')}` });
    }
    if (b.level && !VALID_LEVELS.includes(b.level)) {
      return res.status(400).json({ error: `难度须为：${VALID_LEVELS.join(' / ')}` });
    }
    if (b.min_plan && !(b.min_plan in PLAN_LEVEL)) {
      return res.status(400).json({ error: '门槛须为 free / standard / flagship' });
    }
    if (b.price !== undefined && (Number(b.price) < 0 || !Number.isInteger(Number(b.price)))) {
      return res.status(400).json({ error: '价格须为非负整数（元）' });
    }

    const { rows } = await pool.query(
      `UPDATE courses SET
         title=$2, subtitle=$3, description=$4, icon=$5, cover_url=$6,
         category=$7, level=$8, min_plan=$9, price=$10, sort_order=$11,
         is_public=$12, is_published=$13, preview_enabled=$14,
         updated_at=NOW()
       WHERE id=$1
       RETURNING id, slug, title, subtitle, description, icon, cover_url, category, level,
                 min_plan, price, sort_order, is_public, is_published,
                 publish_status, preview_enabled, updated_at`,
      [cur.id,
       b.title !== undefined ? String(b.title).trim() : cur.title,
       b.subtitle !== undefined ? b.subtitle : cur.subtitle,
       b.description !== undefined ? b.description : cur.description,
       b.icon !== undefined ? b.icon : cur.icon,
       b.cover_url !== undefined ? b.cover_url : cur.cover_url,
       b.category || cur.category,
       b.level || cur.level,
       b.min_plan || cur.min_plan,
       b.price !== undefined ? Number(b.price) : cur.price,
       b.sort_order !== undefined ? Number(b.sort_order) : cur.sort_order,
       b.is_public !== undefined ? !!b.is_public : cur.is_public,
       b.is_published !== undefined ? !!b.is_published : cur.is_published,
       b.preview_enabled !== undefined ? !!b.preview_enabled : cur.preview_enabled,
      ]);

    // 记录变更内容（用于发布历史）
    const changed = {};
    for (const k of ['title', 'subtitle', 'description', 'icon', 'cover_url',
                     'category', 'level', 'min_plan', 'price', 'sort_order',
                     'is_public', 'is_published', 'preview_enabled']) {
      if (b[k] !== undefined && String(b[k]) !== String(cur[k])) {
        changed[k] = { from: cur[k], to: b[k] };
      }
    }
    if (Object.keys(changed).length) {
      await logAction(req, 'update_meta', cur.id, cur.publish_status, cur.publish_status, changed);
    }

    // ── 课程标签 ──
    // 原来标签只能改 SQL：市场页卡片展示 + 筛选都读 course_tags，
    // 管理员在后台改不了 → 补一个可写路径（整体替换，语义最直观）。
    if (b.tags !== undefined) {
      if (!Array.isArray(b.tags)) {
        return res.status(400).json({ error: '标签必须是数组' });
      }
      const tags = [...new Set(b.tags
        .map(t => String(t || '').trim())
        .filter(t => t && t.length <= 40))].slice(0, 12);
      await pool.query(`DELETE FROM course_tags WHERE course_id=$1`, [cur.id]);
      for (let i = 0; i < tags.length; i++) {
        await pool.query(
          `INSERT INTO course_tags (course_id, tag, sort_order) VALUES ($1,$2,$3)
             ON CONFLICT (course_id, tag) DO UPDATE SET sort_order=EXCLUDED.sort_order`,
          [cur.id, tags[i], (i + 1) * 10]);
      }
      const { rows: oldTags } = await pool.query(
        `SELECT tag FROM course_tags WHERE course_id=$1 ORDER BY sort_order`, [cur.id]);
      changed.tags = { from: oldTags.map(t => t.tag), to: tags };
    }

    res.json({ ok: true, course: rows[0], changed });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'slug 已被占用' });
    next(e);
  }
});

// ══════════════════════════════════════════════════════════
// 5. 发布历史 / 定时任务
// ══════════════════════════════════════════════════════════

/**
 * GET /api/admin/courses/manage/:id/logs
 * 发布历史
 */
r.get('/manage/:id/logs', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, action, from_status, to_status, detail, operator, created_at
         FROM course_publish_log WHERE course_id=$1
        ORDER BY created_at DESC LIMIT 100`, [req.params.id]);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/courses/manage/schedules
 * 全站待执行的定时任务
 */
r.get('/manage/schedules', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT sc.id, sc.course_id, sc.action, sc.run_at, sc.created_by, sc.created_at,
              c.title AS course_title, c.slug AS course_slug, c.publish_status
         FROM course_publish_schedule sc
         JOIN courses c ON c.id = sc.course_id
        WHERE sc.executed_at IS NULL AND sc.canceled_at IS NULL
        ORDER BY sc.run_at ASC`);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * DELETE /api/admin/courses/manage/schedules/:sid
 * 取消单个定时任务
 */
r.delete('/manage/schedules/:sid', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `UPDATE course_publish_schedule SET canceled_at=NOW()
        WHERE id=$1 AND executed_at IS NULL AND canceled_at IS NULL
        RETURNING course_id, action`, [req.params.sid]);
    if (!rows[0]) return res.status(404).json({ error: '定时任务不存在或已处理' });

    // 若该课程没有其他待执行任务，把状态从 scheduled 复位
    const { rows: others } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM course_publish_schedule
        WHERE course_id=$1 AND executed_at IS NULL AND canceled_at IS NULL`,
      [rows[0].course_id]);
    if (!others[0].n) {
      await pool.query(
        `UPDATE courses
            SET publish_status = CASE WHEN is_published THEN 'published' ELSE 'draft' END,
                publish_at=NULL, unpublish_at=NULL, updated_at=NOW()
          WHERE id=$1`, [rows[0].course_id]);
    }
    res.json({ ok: true, canceled: true });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 6. 定时任务执行器（由 cron 调用）
// ══════════════════════════════════════════════════════════

/**
 * POST /api/admin/courses/manage/run-schedules
 * 执行到期的定时发布/下架（供 cron 调用，内部鉴权）
 */
r.post('/manage/run-schedules', async (req, res, next) => {
  try {
    const { rows: due } = await pool.query(
      `SELECT sc.id, sc.course_id, sc.action, c.title
         FROM course_publish_schedule sc
         JOIN courses c ON c.id = sc.course_id
        WHERE sc.executed_at IS NULL AND sc.canceled_at IS NULL AND sc.run_at <= NOW()`);

    const applied = [];
    for (const d of due) {
      try {
        if (d.action === 'publish') {
          await pool.query(
            `UPDATE courses SET publish_status='published', is_published=TRUE,
                    published_at=COALESCE(published_at, NOW()), updated_at=NOW()
              WHERE id=$1`, [d.course_id]);
        } else {
          await pool.query(
            `UPDATE courses SET publish_status='draft', is_published=FALSE,
                    unpublish_at=NULL, updated_at=NOW()
              WHERE id=$1`, [d.course_id]);
        }
        await pool.query(
          `UPDATE course_publish_schedule SET executed_at=NOW() WHERE id=$1`, [d.id]);
        await logAction(req, `auto_${d.action}`, d.course_id, null, null,
          { scheduled_id: d.id, title: d.title });
        applied.push({ id: d.id, courseId: d.course_id, action: d.action, title: d.title });
      } catch (e) {
        console.error('[course-publish] 定时任务执行失败:', e.message);
      }
    }

    res.json({ ok: true, applied: applied.length, items: applied });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 7. 课时级发布控制
// ══════════════════════════════════════════════════════════

/**
 * PUT /api/admin/courses/manage/lesson/:lid/publish
 * body: { status, publishAt }
 */
r.put('/manage/lesson/:lid/publish', async (req, res, next) => {
  try {
    const { status, publishAt } = req.body || {};
    if (status && !VALID_STATUS.includes(status)) {
      return res.status(400).json({ error: `状态须为：${VALID_STATUS.join(' / ')}` });
    }
    const { rows } = await pool.query(
      `UPDATE course_lessons
          SET publish_status = COALESCE($2, publish_status),
              publish_at = $3,
              is_published = CASE WHEN $2='published' THEN TRUE
                                  WHEN $2='draft' THEN FALSE
                                  ELSE is_published END,
              updated_at = NOW()
        WHERE id=$1
        RETURNING id, title, publish_status, publish_at, is_published`,
      [req.params.lid, status || null, publishAt || null]);
    if (!rows[0]) return res.status(404).json({ error: '课时不存在' });
    res.json({ ok: true, lesson: rows[0] });
  } catch (e) { next(e); }
});

export default r;
