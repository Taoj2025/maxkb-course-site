/**
 * 管理员 · 课程内容编辑接口
 *
 * 需求（2027-01-01）：后台直接修改课程具体信息、添加内容到页面。
 *
 * 能力：
 *   · 课时增删改（含标题/描述/时长/门槛/排序）
 *   · 课时内容编辑（按内容形态：正文 / 视频链接 / 外链 / 代码 / 练习 / 测验）
 *   · 视频链接自动解析为可嵌入播放地址
 *   · 附件管理
 *   · 内容变更历史（可回滚）
 *
 * ⚠️ admin.html 是只读保护文件，本功能做在独立页面 admin-content.html。
 */

import { Router } from 'express';
import { pool } from '../db/pool.js';
import { authRequired } from '../middleware/auth.js';
import { adminRequired } from '../middleware/admin.js';
import { parseVideoUrl, CONTENT_TYPES } from './content.js';

const r = Router();
r.use(authRequired, adminRequired);

const VALID_TYPES = Object.keys(CONTENT_TYPES);

async function logAction(req, action, targetType, targetId, details) {
  try {
    await pool.query(
      `INSERT INTO admin_logs (admin_email, action, target_type, target_id, details, ip_address)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.email, action, targetType || null, targetId || null,
       details ? JSON.stringify(details) : null, req.ip]
    );
  } catch (e) {
    console.error('[admin-content] 审计写入失败（不影响编辑）:', e.message);
  }
}

/** 保存内容前先记一版历史（可回滚） */
async function snapshot(lessonId, row, editor, note) {
  if (!row) return;
  try {
    await pool.query(
      `INSERT INTO course_content_revisions
         (lesson_id, content_type, content_body, content_json, attachments, edited_by, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      // ⚠️★ 坑：把 **JS 数组/对象直接传给 jsonb 列**，pg 会序列化成 object（`{}`），
      //    而不是 array（`[]`）→ 后续 jsonb_array_length() 直接抛
      //    "cannot get array length of a non-array"。
      //    所以**必须统一 JSON.stringify**，且空数组也要 stringify（[] 是 truthy，
      //    用 `||` 兜底会漏掉它）。
      [lessonId, row.content_type, row.content_body,
       JSON.stringify(row.content_json || {}),
       JSON.stringify(row.attachments || []),
       editor, note || null]);
  } catch (e) {
    console.error('[admin-content] 版本快照失败（不影响保存）:', e.message);
  }
}

// ══════════════════════════════════════════════════════════
// 1. 课程内容树（编辑器左侧目录）
// ══════════════════════════════════════════════════════════

/**
 * GET /api/admin/content/courses
 * 所有课程 + 课时数 + 内容完备度（哪些课时还没写内容）
 */
r.get('/courses', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.id, c.slug, c.title, c.icon, c.category, c.level, c.min_plan, c.price,
              c.is_published, c.sort_order,
              (SELECT COUNT(*)::int FROM course_lessons l
                WHERE l.course_id=c.id AND l.is_published=TRUE) AS lessons_count,
              (SELECT COUNT(*)::int FROM course_lessons l
                JOIN course_lesson_contents cc ON cc.lesson_id=l.id
                WHERE l.course_id=c.id AND l.is_published=TRUE) AS with_content_count
         FROM courses c
        ORDER BY c.sort_order ASC, c.created_at DESC`);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/content/course/:courseId
 * 单课程的课时列表 + 内容状态
 */
r.get('/course/:courseId', async (req, res, next) => {
  try {
    const { rows: cr } = await pool.query(
      `SELECT id, slug, title, subtitle, icon, category, level, min_plan, price, is_published
         FROM courses WHERE id=$1`, [req.params.courseId]);
    if (!cr[0]) return res.status(404).json({ error: '课程不存在' });

    const { rows } = await pool.query(
      `SELECT l.id, l.title, l.description, l.kind, l.duration, l.min_plan, l.sort_order,
              l.is_published,
              cc.content_type, cc.content_body, cc.content_json, cc.attachments,
              cc.estimated_minutes, cc.allow_download,
              (cc.content_body IS NOT NULL AND cc.content_body <> '')
                OR (cc.content_json IS NOT NULL AND cc.content_json <> '{}'::jsonb) AS has_content,
              (SELECT MAX(created_at) FROM course_content_revisions rv WHERE rv.lesson_id=l.id) AS last_revised
         FROM course_lessons l
         LEFT JOIN course_lesson_contents cc ON cc.lesson_id = l.id
        WHERE l.course_id=$1
        ORDER BY l.sort_order ASC, l.id ASC`, [req.params.courseId]);

    res.json({
      ok: true,
      course: cr[0],
      lessons: rows.map(l => ({
        id: l.id, title: l.title, description: l.description, kind: l.kind,
        duration: l.duration, min_plan: l.min_plan, sort_order: l.sort_order,
        is_published: l.is_published,
        contentType: l.content_type || 'doc',
        contentBody: l.content_body,
        contentData: l.content_json || {},
        attachments: l.attachments || [],
        estimatedMinutes: l.estimated_minutes || 0,
        allowDownload: l.allow_download !== false,
        hasContent: !!l.has_content,
        lastRevised: l.last_revised,
      })),
      types: CONTENT_TYPES,
    });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 2. 课时 CRUD
// ══════════════════════════════════════════════════════════

/**
 * POST /api/admin/content/course/:courseId/lessons
 * 新增课时
 */
r.post('/course/:courseId/lessons', async (req, res, next) => {
  try {
    const { title, description, kind = 'doc', duration, min_plan = 'standard', sort_order } = req.body || {};
    if (!title || !String(title).trim()) return res.status(400).json({ error: '课时标题必填' });

    const { rows: cr } = await pool.query(`SELECT id FROM courses WHERE id=$1`, [req.params.courseId]);
    if (!cr[0]) return res.status(404).json({ error: '课程不存在' });

    // 排序：未指定则排到末尾
    let so = sort_order;
    if (so === undefined || so === null || so === '') {
      const { rows: mx } = await pool.query(
        `SELECT COALESCE(MAX(sort_order),0)+10 AS nxt FROM course_lessons WHERE course_id=$1`,
        [req.params.courseId]);
      so = mx[0].nxt;
    }

    const { rows } = await pool.query(
      `INSERT INTO course_lessons
         (course_id, title, description, kind, duration, min_plan, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, title, description, kind, duration, min_plan, sort_order, is_published`,
      [req.params.courseId, String(title).trim(), description || null,
       kind, duration || null, min_plan, so]);

    // 同步 lessons_count
    await pool.query(
      `UPDATE courses SET lessons_count = (
         SELECT COUNT(*)::int FROM course_lessons l
          WHERE l.course_id=$1 AND l.is_published=TRUE), updated_at=NOW()
        WHERE id=$1`, [req.params.courseId]);

    await logAction(req, 'content.lesson_create', 'course_lesson', rows[0].id,
      { course_id: req.params.courseId, title: rows[0].title });

    res.json({ ok: true, lesson: rows[0] });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: '同一课程下已存在同名课时' });
    next(e);
  }
});

/**
 * PUT /api/admin/content/lesson/:lessonId
 * 修改课时基本信息（标题/描述/时长/门槛/排序/发布状态）
 */
r.put('/lesson/:lessonId', async (req, res, next) => {
  try {
    const { title, description, kind, duration, min_plan, sort_order, is_published } = req.body || {};
    const { rows: cur } = await pool.query(
      `SELECT id, course_id, title, description, kind, duration, min_plan, sort_order, is_published
         FROM course_lessons WHERE id=$1`, [req.params.lessonId]);
    if (!cur[0]) return res.status(404).json({ error: '课时不存在' });
    const c = cur[0];

    const { rows } = await pool.query(
      `UPDATE course_lessons
          SET title=$2, description=$3, kind=$4, duration=$5, min_plan=$6,
              sort_order=$7, is_published=$8, updated_at=NOW()
        WHERE id=$1
        RETURNING id, title, description, kind, duration, min_plan, sort_order, is_published`,
      [c.id,
       title !== undefined ? String(title).trim() : c.title,
       description !== undefined ? (String(description).trim() || null) : c.description,
       kind || c.kind,
       // 空串归一成 NULL —— 后台把时长文案清空时不该存成 ''
       duration !== undefined ? (String(duration).trim() || null) : c.duration,
       min_plan || c.min_plan,
       sort_order !== undefined ? sort_order : c.sort_order,
       is_published !== undefined ? !!is_published : c.is_published]);

    await pool.query(
      `UPDATE courses SET lessons_count = (
         SELECT COUNT(*)::int FROM course_lessons l
          WHERE l.course_id=$1 AND l.is_published=TRUE), updated_at=NOW()
        WHERE id=$1`, [c.course_id]);

    await logAction(req, 'content.lesson_update', 'course_lesson', c.id,
      { title: rows[0].title });

    res.json({ ok: true, lesson: rows[0] });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: '同一课程下已存在同名课时' });
    next(e);
  }
});

/**
 * DELETE /api/admin/content/lesson/:lessonId
 */
r.delete('/lesson/:lessonId', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `DELETE FROM course_lessons WHERE id=$1 RETURNING course_id`, [req.params.lessonId]);
    if (!rows[0]) return res.status(404).json({ error: '课时不存在' });

    await pool.query(
      `UPDATE courses SET lessons_count = (
         SELECT COUNT(*)::int FROM course_lessons l
          WHERE l.course_id=$1 AND l.is_published=TRUE), updated_at=NOW()
        WHERE id=$1`, [rows[0].course_id]);

    await logAction(req, 'content.lesson_delete', 'course_lesson', req.params.lessonId, null);
    res.json({ ok: true, deleted: true });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/content/course/:courseId/lessons/reorder
 * body: { order: [lessonId, ...] }
 * 批量调整课时顺序
 */
r.post('/course/:courseId/lessons/reorder', async (req, res, next) => {
  try {
    const { order } = req.body || {};
    if (!Array.isArray(order) || !order.length) {
      return res.status(400).json({ error: '缺少 order 数组' });
    }
    for (let i = 0; i < order.length; i++) {
      await pool.query(
        `UPDATE course_lessons SET sort_order=$3, updated_at=NOW()
          WHERE id=$1 AND course_id=$2`, [order[i], req.params.courseId, (i + 1) * 10]);
    }
    await logAction(req, 'content.lesson_reorder', 'course', req.params.courseId,
      { count: order.length });
    res.json({ ok: true, reordered: order.length });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 3. 课时内容编辑（核心）
// ══════════════════════════════════════════════════════════

/**
 * PUT /api/admin/content/lesson/:lessonId/content
 * body: {
 *   content_type, content_body, content_json, attachments,
 *   estimated_minutes, allow_download, note
 * }
 */
r.put('/lesson/:lessonId/content', async (req, res, next) => {
  try {
    const { rows: lrows } = await pool.query(
      `SELECT id, course_id, title FROM course_lessons WHERE id=$1`, [req.params.lessonId]);
    const lesson = lrows[0];
    if (!lesson) return res.status(404).json({ error: '课时不存在' });

    const {
      content_type = 'doc', content_body = null, content_json = {},
      attachments = [], estimated_minutes = 0, allow_download = true, note,
    } = req.body || {};

    if (!VALID_TYPES.includes(content_type)) {
      return res.status(400).json({
        error: `不支持的内容形态：${content_type}`,
        allowed: VALID_TYPES,
      });
    }

    // ── 按形态做规范化与校验 ──
    let data = content_json || {};
    let body = content_body;

    if (content_type === 'video') {
      const rawUrl = data.video_url || data.url;
      if (!rawUrl) return res.status(400).json({ error: '视频类型必须填写视频链接' });
      const parsed = parseVideoUrl(rawUrl);
      if (!parsed) return res.status(400).json({ error: '视频链接无法解析' });
      // 保留解析出的全部字段（page / provider / embedUrl / pageUrl / note …）
      // ⚠️ 不要用白名单重建对象 —— 会丢掉 page 等解析信息
      data = Object.assign({}, parsed, {
        video_url: rawUrl,
        duration: data.duration || parsed.duration || null,
        cover: data.cover || parsed.cover || null,
      });
      body = null;   // 视频类型不存正文
    } else if (content_type === 'link') {
      const rawUrl = data.link_url || data.url;
      if (!rawUrl) return res.status(400).json({ error: '链接类型必须填写目标地址' });
      // 只允许 http/https，防 javascript: 注入
      if (!/^https?:\/\//i.test(rawUrl)) {
        return res.status(400).json({ error: '链接必须以 http:// 或 https:// 开头' });
      }
      data = {
        link_url: rawUrl,
        link_label: data.link_label || '打开链接',
        source: data.source || 'external',
        openInNewTab: data.openInNewTab !== false,
      };
      body = null;
    } else if (content_type === 'code') {
      if (!body || !String(body).trim()) {
        return res.status(400).json({ error: '代码类型必须填写代码内容' });
      }
      data = {
        language: data.language || 'python',
        filename: data.filename || null,
        // ★ 字段名统一用 repo_url（前端表单用的是 repo_url）
        //   同时兼容历史的 repoUrl 读入
        repo_url: data.repo_url || data.repoUrl || null,
      };
    } else if (content_type === 'practice') {
      if (!body || !String(body).trim()) {
        return res.status(400).json({ error: '练习类型必须填写实验说明' });
      }
      data = {
        instructions: body,
        deliverables: Array.isArray(data.deliverables) ? data.deliverables : [],
      };
      // ⚠️ 2027-01-02 修：原来在这里把 body 置 null。
      //   后果：后台保存的「练习/实验」课时，学员端 learn.html 走 else 分支
      //   只渲染 C.body → 正文变 null → 学员看到「该课时内容还在编写中…」，
      //   管理员明明写了内容，学员端却是空的。
      //   修法：正文与 instructions 同源保留（两边都兜底），学员端立即可见。
    } else if (content_type === 'quiz') {
      const questions = Array.isArray(data.questions) ? data.questions : [];
      if (!questions.length && (!body || !String(body).trim())) {
        return res.status(400).json({ error: '测验类型必须填写题目或正文' });
      }
      // 题面正文留在 body（学员端渲染 Markdown），
      // 结构化题目留在 questions（学员端渲染成题卡），两者可并存。
      data = { questions };
    } else {
      // doc：正文必须有内容
      if (!body || !String(body).trim()) {
        return res.status(400).json({ error: '正文类型必须填写内容' });
      }
      data = {};
    }

    // 附件规范化
    const atts = (Array.isArray(attachments) ? attachments : [])
      .filter(a => a && a.url && a.name)
      .map(a => ({
        name: String(a.name).slice(0, 200),
        url: String(a.url).slice(0, 1000),
        size: a.size || null,
        type: a.type || null,
      }));

    // 保存前先快照（保留旧版本供回滚）
    const { rows: old } = await pool.query(
      `SELECT content_type, content_body, content_json, attachments FROM course_lesson_contents
        WHERE lesson_id=$1`, [lesson.id]);
    await snapshot(lesson.id, old[0] || null, req.user.email, note);

    const { rows } = await pool.query(
      `INSERT INTO course_lesson_contents
         (lesson_id, content_type, content_body, content_json, attachments,
          estimated_minutes, allow_download, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())
       ON CONFLICT (lesson_id) DO UPDATE SET
         content_type=EXCLUDED.content_type,
         content_body=EXCLUDED.content_body,
         content_json=EXCLUDED.content_json,
         attachments=EXCLUDED.attachments,
         estimated_minutes=EXCLUDED.estimated_minutes,
         allow_download=EXCLUDED.allow_download,
         updated_at=NOW()
       RETURNING lesson_id, content_type, content_body, content_json, attachments,
                 estimated_minutes, allow_download, updated_at`,
      [lesson.id, content_type, body, JSON.stringify(data), JSON.stringify(atts),
       Number(estimated_minutes) || 0, !!allow_download]);

    // 课时 kind 与内容形态对齐（前端图标一致）
    await pool.query(
      `UPDATE course_lessons SET kind=$2, updated_at=NOW() WHERE id=$1`,
      [lesson.id, content_type]);

    await logAction(req, 'content.update', 'course_lesson', lesson.id,
      { type: content_type, course_id: lesson.course_id });

    res.json({
      ok: true,
      content: {
        lessonId: rows[0].lesson_id,
        type: rows[0].content_type,
        body: rows[0].content_body,
        data: rows[0].content_json,
        attachments: rows[0].attachments,
        estimatedMinutes: rows[0].estimated_minutes,
        allowDownload: rows[0].allow_download,
        updatedAt: rows[0].updated_at,
      },
    });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/content/lesson/:lessonId/revisions
 * 内容变更历史
 */
r.get('/lesson/:lessonId/revisions', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      // ⚠️ jsonb_array_length(NULL) 会抛 "cannot get array length of a non-array"
      //    （attachments 列有 DEFAULT，但显式插入 NULL 时会存 NULL）
      //    故统一用 COALESCE 兜底。
      `SELECT id, content_type, edited_by, note, created_at,
              length(content_body) AS body_length,
              content_json->>'provider' AS provider,
              COALESCE(jsonb_array_length(attachments), 0) AS attachment_count
         FROM course_content_revisions
        WHERE lesson_id=$1
        ORDER BY created_at DESC
        LIMIT 50`, [req.params.lessonId]);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/content/revision/:revId/restore
 * 回滚到某个历史版本
 */
r.post('/revision/:revId/restore', async (req, res, next) => {
  try {
    const { rows: rv } = await pool.query(
      `SELECT * FROM course_content_revisions WHERE id=$1`, [req.params.revId]);
    if (!rv[0]) return res.status(404).json({ error: '历史版本不存在' });
    const rev = rv[0];

    // 回滚前先把当前版本也存一份（可再回滚回来）
    const { rows: cur } = await pool.query(
      `SELECT content_type, content_body, content_json, attachments FROM course_lesson_contents
        WHERE lesson_id=$1`, [rev.lesson_id]);
    await snapshot(rev.lesson_id, cur[0] || null, req.user.email, '回滚前自动备份');

    await pool.query(
      `INSERT INTO course_lesson_contents
         (lesson_id, content_type, content_body, content_json, attachments, updated_at)
       VALUES ($1,$2,$3,$4,$5,NOW())
       ON CONFLICT (lesson_id) DO UPDATE SET
         content_type=EXCLUDED.content_type,
         content_body=EXCLUDED.content_body,
         content_json=EXCLUDED.content_json,
         attachments=EXCLUDED.attachments,
         updated_at=NOW()`,
      [rev.lesson_id, rev.content_type, rev.content_body,
       // ⚠️ 必须 JSON.stringify —— 直传 JS 对象给 jsonb 列会序列化成 object/报错
       JSON.stringify(rev.content_json || {}),
       JSON.stringify(rev.attachments || [])]);

    await logAction(req, 'content.restore', 'course_lesson', rev.lesson_id,
      { revision_id: rev.id });

    res.json({ ok: true, restored: true });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/content/parse-video
 * 单独解析视频链接（前端预览用）
 */
r.post('/parse-video', (req, res, next) => {
  try {
    const parsed = parseVideoUrl((req.body || {}).url);
    if (!parsed) return res.status(400).json({ error: '链接无法解析' });
    res.json({ ok: true, ...parsed });
  } catch (e) { next(e); }
});

export default r;
