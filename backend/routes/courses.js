/**
 * 课程路由（商业化核心）
 *
 * 付费墙规则（2026-12-31 需求）：
 *   1) 未登录 → 只能看到课程的「公开卡片」（标题、分类、简介摘要），
 *      **看不到课时列表、课程详情、下载入口**。
 *   2) 已登录 → 按会员等级过滤：
 *        - 会员等级 >= 课程 min_plan → 看全部课时 + 可选课
 *        - 等级不足 → 只看课程卡片 + 明确的升级提示（不泄露课时内容）
 *   3) 选课（enroll）需要：已登录 + 会员等级达标
 *
 * ⚠️ 路由顺序很重要：具体路径（/enrolled/list、/lessons/:id/progress、/meta/plans）
 *    必须注册在 /:slug 之前，否则会被 slug 通配吃掉。
 *
 * ⚠️ 安全要点：所有 SQL 参数化；权限判断全部在后端做，
 *    前端的隐藏只是体验，不是安全边界。
 */

import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';
import { authRequired } from '../middleware/auth.js';

const r = Router();

const PLAN_LEVEL = { free: 0, standard: 1, flagship: 2 };

/** 从 token 解析当前用户（可选 —— 未登录返回 null） */
async function currentUser(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await pool.query(
      `SELECT id, email, role, plan_id, status FROM users WHERE id=$1`, [payload.sub]);
    const u = rows[0];
    if (!u || u.status !== 'active') return null;
    return u;
  } catch (e) {
    return null;
  }
}

// ══════════════════════════════════════════════════════════
// 1. 具体路径（必须在前）
// ══════════════════════════════════════════════════════════


/**
 * GET /api/courses/my-progress
 * 当前用户所有已完成/进行中的课时记录
 */
r.get('/my-progress', authRequired, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT lp.lesson_id, lp.completed, lp.completed_at, lp.updated_at,
              l.course_id
         FROM lesson_progress lp
         JOIN course_lessons l ON l.id = lp.lesson_id
        WHERE lp.user_id = $1
        ORDER BY lp.updated_at DESC`, [req.user.sub]);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * GET /api/courses/enrolled/list
 * 我的课程（学习中心）
 */
r.get('/enrolled/list', authRequired, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.id, c.slug, c.title, c.subtitle, c.icon, c.category, c.level,
              c.lessons_count, c.duration, c.min_plan,
              e.status, e.progress, e.enrolled_at, e.last_lesson_id
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
        WHERE e.user_id = $1 AND e.status <> 'dropped'
        ORDER BY e.enrolled_at DESC`, [req.user.sub]);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * POST /api/courses/lessons/:id/progress
 * body: { completed: true|false }
 */
r.post('/lessons/:id/progress', authRequired, async (req, res, next) => {
  try {
    const { completed = true } = req.body || {};

    const { rows: lrows } = await pool.query(
      `SELECT l.id, l.course_id, l.min_plan FROM course_lessons l WHERE l.id=$1`,
      [req.params.id]);
    const lesson = lrows[0];
    if (!lesson) return res.status(404).json({ error: '课时不存在' });

    const { rows: urows } = await pool.query(
      `SELECT plan_id, status FROM users WHERE id=$1`, [req.user.sub]);
    const u = urows[0];
    if (!u || u.status !== 'active') return res.status(403).json({ error: '账户不可用' });
    if ((PLAN_LEVEL[u.plan_id] ?? 0) < (PLAN_LEVEL[lesson.min_plan] ?? 0)) {
      return res.status(402).json({ error: '会员等级不足', required_plan: lesson.min_plan });
    }

    const { rows: erows } = await pool.query(
      `SELECT id FROM enrollments WHERE user_id=$1 AND course_id=$2 AND status='active'`,
      [req.user.sub, lesson.course_id]);
    if (!erows[0]) {
      return res.status(403).json({ error: '请先选择该课程' });
    }

    await pool.query(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed, completed_at)
       VALUES ($1,$2,$3, CASE WHEN $3 THEN NOW() ELSE NULL END)
       ON CONFLICT (user_id, lesson_id)
       DO UPDATE SET completed = EXCLUDED.completed,
                     completed_at = EXCLUDED.completed_at,
                     updated_at = NOW()`,
      [req.user.sub, lesson.id, !!completed]);

    const { rows: cnt } = await pool.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE lp.completed)::int AS done
         FROM course_lessons l
         LEFT JOIN lesson_progress lp
                ON lp.lesson_id = l.id AND lp.user_id = $2
        WHERE l.course_id = $1 AND l.is_published = TRUE AND l.publish_status = 'published'`,
      [lesson.course_id, req.user.sub]);
    const total = cnt[0].total || 0;
    const done = cnt[0].done || 0;
    const progress = total ? Math.round((done / total) * 100) : 0;

    await pool.query(
      `UPDATE enrollments SET progress=$3, last_lesson_id=$4, updated_at=NOW()
        WHERE user_id=$1 AND course_id=$2`,
      [req.user.sub, lesson.course_id, progress, lesson.id]);

    res.json({ ok: true, progress, completed: done, total });
  } catch (e) { next(e); }
});

/**
 * GET /api/courses/meta/plans
 */
r.get('/meta/plans', (_req, res) => {
  res.json({
    ok: true,
    plans: [
      { id: 'free', name: '体验会员', level: 0 },
      { id: 'standard', name: '标准会员', level: 1 },
      { id: 'flagship', name: '旗舰会员', level: 2 },
    ],
  });
});

// ══════════════════════════════════════════════════════════
// 2. 课程列表与详情
// ══════════════════════════════════════════════════════════

/**
 * GET /api/courses
 * query: category, level, enrolled
 */
r.get('/', async (req, res, next) => {
  try {
    const user = await currentUser(req);
    const { category, level, enrolled } = req.query;

    const args = [];
    const conds = [`c.is_published = TRUE AND c.publish_status = 'published' AND (c.publish_at IS NULL OR c.publish_at <= NOW())`];

    if (category && category !== 'all') { args.push(category); conds.push(`c.category = $${args.length}`); }
    if (level && level !== 'all')     { args.push(level);     conds.push(`c.level = $${args.length}`); }

    // ⚠️ 2027-01-02 修：原来「已选课」过滤拼在 ORDER BY 之后 ——
    //   "ORDER BY c.sort_order ASC ... AND EXISTS (...)" → PostgreSQL 报
    //   syntax error at or near "AND"，页面显示「加载失败」。
    //   现在把过滤条件并进 conds，ORDER BY 永远在最后。
    if (enrolled === '1' && user) {
      args.push(user.id);
      conds.push(`EXISTS (SELECT 1 FROM enrollments e
                     WHERE e.course_id = c.id AND e.user_id = $${args.length})`);
    }

    const sql = `
      SELECT c.id, c.slug, c.title, c.subtitle, c.description, c.icon, c.cover_url,
             c.category, c.level, c.lessons_count, c.duration, c.min_plan,
             c.price, c.sort_order, c.created_at, c.updated_at
        FROM courses c
       WHERE ${conds.join(' AND ')}
       ORDER BY c.sort_order ASC, c.created_at DESC`;

    const { rows } = await pool.query(sql, args);
    const userLevel = user ? (PLAN_LEVEL[user.plan_id] ?? 0) : -1;
    const loggedIn = !!user;

    let cards = rows.map(c => ({
      id: c.id, slug: c.slug, title: c.title, subtitle: c.subtitle,
      icon: c.icon, cover_url: c.cover_url, category: c.category,
      level: c.level, lessons_count: c.lessons_count, duration: c.duration,
      min_plan: c.min_plan, price: c.price,
      // 未登录只给简介摘要，不给完整 description
      description: loggedIn ? c.description : (c.subtitle || (c.description || '').slice(0, 60)),
      locked: !loggedIn || userLevel < (PLAN_LEVEL[c.min_plan] ?? 0),
      enrolled: false,
      lessons: null,
    }));

    if (loggedIn && cards.length) {
      const { rows: er } = await pool.query(
        `SELECT course_id, status, progress FROM enrollments WHERE user_id=$1`, [user.id]);
      const map = Object.fromEntries(er.map(e => [e.course_id, e]));
      cards = cards.map(c => {
        const e = map[c.id];
        return { ...c, enrolled: !!e, enrollment_status: e?.status || null, progress: e?.progress || 0 };
      });
    }

    // 达标的课程附带课时列表
    const unlocked = cards.filter(c => !c.locked);
    if (unlocked.length) {
      const { rows: ls } = await pool.query(
        `SELECT id, course_id, title, description, kind, content_url, duration,
                resource_slug, min_plan, sort_order
           FROM course_lessons
          WHERE course_id = ANY($1::uuid[]) AND is_published = TRUE
            AND publish_status = 'published'
          ORDER BY course_id, sort_order ASC, id ASC`, [unlocked.map(c => c.id)]);
      const byCourse = {};
      for (const l of ls) (byCourse[l.course_id] ||= []).push(l);
      cards = cards.map(c => ({ ...c, lessons: c.locked ? null : (byCourse[c.id] || []) }));
    }

    res.json({
      ok: true, loggedIn,
      userEmail: user?.email || null,
      plan: user?.plan_id || null,
      isAdmin: user?.role === 'admin',
      items: cards, total: cards.length,
    });
  } catch (e) { next(e); }
});

/**
 * GET /api/courses/:slug
 */
r.get('/:slug', async (req, res, next) => {
  try {
    const user = await currentUser(req);
    const { rows } = await pool.query(
      // 可见性规则（与 market.js 一致）：已发布 + 状态为 published + 定时上线时间已到
      `SELECT * FROM courses
        WHERE slug=$1 AND is_published=TRUE AND publish_status='published' AND publish_status='published'
          AND (publish_at IS NULL OR publish_at <= NOW())`, [req.params.slug]);
    const c = rows[0];
    if (!c) return res.status(404).json({ error: '课程不存在或已下架' });

    const userLevel = user ? (PLAN_LEVEL[user.plan_id] ?? 0) : -1;
    const locked = !user || userLevel < (PLAN_LEVEL[c.min_plan] ?? 0);

    let lessons = null;
    let enrollment = null;
    if (!locked) {
      const { rows: ls } = await pool.query(
        `SELECT id, title, description, kind, content_url, duration, resource_slug, min_plan, sort_order
           FROM course_lessons WHERE course_id=$1 AND is_published=TRUE AND publish_status='published' AND publish_status='published'
          ORDER BY sort_order ASC, id ASC`, [c.id]);
      lessons = ls;
      if (user) {
        const { rows: er } = await pool.query(
          `SELECT status, progress FROM enrollments WHERE user_id=$1 AND course_id=$2`,
          [user.id, c.id]);
        enrollment = er[0] || null;
      }
    }

    res.json({
      ok: true,
      loggedIn: !!user,
      plan: user?.plan_id || null,
      course: {
        id: c.id, slug: c.slug, title: c.title,
        subtitle: locked ? (c.subtitle || (c.description || '').slice(0, 60)) : c.subtitle,
        description: locked ? null : c.description,
        icon: c.icon, cover_url: c.cover_url, category: c.category,
        level: c.level, lessons_count: c.lessons_count, duration: c.duration,
        min_plan: c.min_plan, price: c.price,
      },
      locked,
      requiredPlan: c.min_plan,
      lessons,
      enrollment,
    });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 3. 选课
// ══════════════════════════════════════════════════════════

/**
 * POST /api/courses/:id/enroll
 */
r.post('/:id/enroll', authRequired, async (req, res, next) => {
  try {
    const { rows: urows } = await pool.query(
      `SELECT id, plan_id, status FROM users WHERE id=$1`, [req.user.sub]);
    const u = urows[0];
    if (!u || u.status !== 'active') {
      return res.status(403).json({ error: '账户不可用' });
    }

    const { rows: crows } = await pool.query(
      `SELECT id, slug, title, min_plan, price FROM courses WHERE id=$1 AND is_published=TRUE AND publish_status='published' AND publish_status='published' AND (publish_at IS NULL OR publish_at <= NOW())`,
      [req.params.id]);
    const course = crows[0];
    if (!course) return res.status(404).json({ error: '课程不存在或已下架' });

    const userLevel = PLAN_LEVEL[u.plan_id] ?? 0;
    const needLevel = PLAN_LEVEL[course.min_plan] ?? 0;
    if (userLevel < needLevel) {
      return res.status(402).json({
        error: '会员等级不足，无法选择该课程',
        required_plan: course.min_plan,
        current_plan: u.plan_id,
      });
    }

    if (course.price > 0) {
      const { rows: paid } = await pool.query(
        `SELECT plan_id FROM users WHERE id=$1 AND plan_id='flagship'`, [u.id]);
      if (!paid[0]) {
        return res.status(402).json({
          error: '该课程需单独购买，请联系小陶老师开通',
          price: course.price,
        });
      }
    }

    const { rows } = await pool.query(
      `INSERT INTO enrollments (user_id, course_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, course_id)
       DO UPDATE SET status='active', updated_at=NOW()
       RETURNING id, status, progress, enrolled_at`,
      [u.id, course.id]);

    res.json({ ok: true, courseId: course.id, courseTitle: course.title, enrollment: rows[0] });
  } catch (e) { next(e); }
});

/**
 * POST /api/courses/:id/unenroll
 */
r.post('/:id/unenroll', authRequired, async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      `UPDATE enrollments SET status='dropped', updated_at=NOW()
        WHERE user_id=$1 AND course_id=$2 AND status='active'`,
      [req.user.sub, req.params.id]);
    res.json({ ok: true, dropped: rowCount });
  } catch (e) { next(e); }
});

export default r;
