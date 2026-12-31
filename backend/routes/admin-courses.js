/**
 * 管理员 · 课程管理接口
 *
 * 需求（2026-12-31）：管理员可上传课程到课程信息页面。
 *
 * 全部走 adminRequired（配合 authRequired）。
 * 所有写操作记入 admin_logs，可审计。
 */

import { Router } from 'express';
import { pool } from '../db/pool.js';
import { authRequired } from '../middleware/auth.js';
import { adminRequired } from '../middleware/admin.js';

const r = Router();
r.use(authRequired, adminRequired);

const VALID_CATEGORIES = ['course', 'topic', 'practice', 'scenario'];
const VALID_LEVELS = ['beginner', 'intermediate', 'advanced'];
const VALID_KINDS = ['video', 'doc', 'code', 'practice', 'quiz'];
const VALID_PLANS = ['free', 'standard', 'flagship'];

async function logAction(req, action, targetType, targetId, details) {
  await pool.query(
    `INSERT INTO admin_logs (admin_email, action, target_type, target_id, details, ip_address)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [req.user.email, action, targetType || null, targetId || null,
     details ? JSON.stringify(details) : null, req.ip]
  );
}

// ============ 课程 CRUD ============

// GET /api/admin/courses
r.get('/courses', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.*, u.email AS created_by_email,
              (SELECT COUNT(*)::int FROM course_lessons l WHERE l.course_id=c.id) AS lessons_total,
              (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id=c.id AND e.status='active') AS students
         FROM courses c
         LEFT JOIN users u ON u.id = c.created_by
        ORDER BY c.sort_order ASC, c.created_at DESC`);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

// GET /api/admin/courses/:id
r.get('/courses/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM courses WHERE id=$1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: '课程不存在' });
    const { rows: lessons } = await pool.query(
      `SELECT * FROM course_lessons WHERE course_id=$1 ORDER BY sort_order ASC, id ASC`,
      [req.params.id]);
    res.json({ ok: true, course: rows[0], lessons });
  } catch (e) { next(e); }
});

// POST /api/admin/courses   —— 新建课程
r.post('/courses', async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.title || !String(b.title).trim()) {
      return res.status(400).json({ error: '课程标题必填' });
    }
    if (!b.slug || !String(b.slug).trim()) {
      return res.status(400).json({ error: '课程标识 slug 必填' });
    }
    if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(String(b.slug))) {
      return res.status(400).json({ error: 'slug 只能含小写字母、数字和中划线（2-61 位）' });
    }
    if (b.category && !VALID_CATEGORIES.includes(b.category)) {
      return res.status(400).json({ error: `category 必须是 ${VALID_CATEGORIES.join('/')}` });
    }
    if (b.level && !VALID_LEVELS.includes(b.level)) {
      return res.status(400).json({ error: `level 必须是 ${VALID_LEVELS.join('/')}` });
    }
    if (b.min_plan && !VALID_PLANS.includes(b.min_plan)) {
      return res.status(400).json({ error: `min_plan 必须是 ${VALID_PLANS.join('/')}` });
    }

    const { rows } = await pool.query(
      `INSERT INTO courses
         (slug, title, subtitle, description, icon, cover_url, category, level,
          lessons_count, duration, min_plan, is_published, is_public, price,
          sort_order, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       RETURNING *`,
      [
        String(b.slug).trim().toLowerCase(),
        String(b.title).trim(),
        b.subtitle || null,
        b.description || null,
        b.icon || '📘',
        b.cover_url || null,
        b.category || 'course',
        b.level || 'beginner',
        Number(b.lessons_count) || 0,
        b.duration || null,
        b.min_plan || 'standard',
        b.is_published !== false,
        !!b.is_public,
        Number(b.price) || 0,
        Number(b.sort_order) || 0,
        req.user.sub,
      ]);

    await logAction(req, 'create_course', 'course', rows[0].id, { title: rows[0].title });
    res.json({ ok: true, course: rows[0] });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: '该 slug 已被占用' });
    next(e);
  }
});

// PUT /api/admin/courses/:id   —— 编辑课程
r.put('/courses/:id', async (req, res, next) => {
  try {
    const b = req.body || {};
    const fields = [];
    const args = [];
    const set = (col, val) => { args.push(val); fields.push(`${col}=$${args.length}`); };

    if (b.title !== undefined)   set('title', String(b.title).trim());
    if (b.subtitle !== undefined) set('subtitle', b.subtitle || null);
    if (b.description !== undefined) set('description', b.description || null);
    if (b.icon !== undefined)     set('icon', b.icon || '📘');
    if (b.cover_url !== undefined) set('cover_url', b.cover_url || null);
    if (b.category !== undefined) {
      if (!VALID_CATEGORIES.includes(b.category)) {
        return res.status(400).json({ error: `category 必须是 ${VALID_CATEGORIES.join('/')}` });
      }
      set('category', b.category);
    }
    if (b.level !== undefined) {
      if (!VALID_LEVELS.includes(b.level)) {
        return res.status(400).json({ error: `level 必须是 ${VALID_LEVELS.join('/')}` });
      }
      set('level', b.level);
    }
    if (b.lessons_count !== undefined) set('lessons_count', Number(b.lessons_count) || 0);
    if (b.duration !== undefined)  set('duration', b.duration || null);
    if (b.min_plan !== undefined) {
      if (!VALID_PLANS.includes(b.min_plan)) {
        return res.status(400).json({ error: `min_plan 必须是 ${VALID_PLANS.join('/')}` });
      }
      set('min_plan', b.min_plan);
    }
    if (b.is_published !== undefined) set('is_published', !!b.is_published);
    if (b.is_public !== undefined)    set('is_public', !!b.is_public);
    if (b.price !== undefined)        set('price', Number(b.price) || 0);
    if (b.sort_order !== undefined)   set('sort_order', Number(b.sort_order) || 0);

    if (!fields.length) return res.status(400).json({ error: '没有要更新的字段' });

    args.push(req.params.id);
    const { rows } = await pool.query(
      `UPDATE courses SET ${fields.join(', ')}, updated_at=NOW()
        WHERE id=$${args.length} RETURNING *`, args);
    if (!rows[0]) return res.status(404).json({ error: '课程不存在' });

    await logAction(req, 'update_course', 'course', req.params.id, { fields: Object.keys(b) });
    res.json({ ok: true, course: rows[0] });
  } catch (e) { next(e); }
});

// DELETE /api/admin/courses/:id   —— 下架（软删除，保留选课记录）
r.delete('/courses/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `UPDATE courses SET is_published=FALSE, updated_at=NOW()
        WHERE id=$1 RETURNING id, title`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: '课程不存在' });
    await logAction(req, 'unpublish_course', 'course', req.params.id, { title: rows[0].title });
    res.json({ ok: true, unpublished: rows[0] });
  } catch (e) { next(e); }
});

// ============ 课时 CRUD ============

// POST /api/admin/courses/:id/lessons   —— 添加课时
r.post('/courses/:id/lessons', async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.title || !String(b.title).trim()) {
      return res.status(400).json({ error: '课时标题必填' });
    }
    if (b.kind && !VALID_KINDS.includes(b.kind)) {
      return res.status(400).json({ error: `kind 必须是 ${VALID_KINDS.join('/')}` });
    }
    if (b.min_plan && !VALID_PLANS.includes(b.min_plan)) {
      return res.status(400).json({ error: `min_plan 必须是 ${VALID_PLANS.join('/')}` });
    }

    const { rows: crows } = await pool.query(
      `SELECT id, title FROM courses WHERE id=$1`, [req.params.id]);
    if (!crows[0]) return res.status(404).json({ error: '课程不存在' });

    const { rows } = await pool.query(
      `INSERT INTO course_lessons
         (course_id, title, description, kind, content_url, duration, resource_slug, min_plan, sort_order, is_published)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        req.params.id,
        String(b.title).trim(),
        b.description || null,
        b.kind || 'doc',
        b.content_url || null,
        b.duration || null,
        b.resource_slug || null,
        b.min_plan || 'standard',
        Number(b.sort_order) || 0,
        b.is_published !== false,
      ]);

    // 同步课时数
    await pool.query(
      `UPDATE courses SET lessons_count = (
         SELECT COUNT(*)::int FROM course_lessons l
          WHERE l.course_id=$1 AND l.is_published=TRUE
       ), updated_at=NOW() WHERE id=$1`, [req.params.id]);

    await logAction(req, 'create_lesson', 'lesson', rows[0].id, { courseId: req.params.id, title: rows[0].title });
    res.json({ ok: true, lesson: rows[0] });
  } catch (e) { next(e); }
});

// PUT /api/admin/lessons/:id
r.put('/lessons/:id', async (req, res, next) => {
  try {
    const b = req.body || {};
    const fields = [];
    const args = [];
    const set = (col, val) => { args.push(val); fields.push(`${col}=$${args.length}`); };

    if (b.title !== undefined)       set('title', String(b.title).trim());
    if (b.description !== undefined) set('description', b.description || null);
    if (b.kind !== undefined) {
      if (!VALID_KINDS.includes(b.kind)) {
        return res.status(400).json({ error: `kind 必须是 ${VALID_KINDS.join('/')}` });
      }
      set('kind', b.kind);
    }
    if (b.content_url !== undefined)   set('content_url', b.content_url || null);
    if (b.duration !== undefined)      set('duration', b.duration || null);
    if (b.resource_slug !== undefined) set('resource_slug', b.resource_slug || null);
    if (b.min_plan !== undefined) {
      if (!VALID_PLANS.includes(b.min_plan)) {
        return res.status(400).json({ error: `min_plan 必须是 ${VALID_PLANS.join('/')}` });
      }
      set('min_plan', b.min_plan);
    }
    if (b.sort_order !== undefined)   set('sort_order', Number(b.sort_order) || 0);
    if (b.is_published !== undefined) set('is_published', !!b.is_published);

    if (!fields.length) return res.status(400).json({ error: '没有要更新的字段' });

    args.push(req.params.id);
    const { rows } = await pool.query(
      `UPDATE course_lessons SET ${fields.join(', ')}, updated_at=NOW()
        WHERE id=$${args.length} RETURNING *`, args);
    if (!rows[0]) return res.status(404).json({ error: '课时不存在' });

    await logAction(req, 'update_lesson', 'lesson', req.params.id, { fields: Object.keys(b) });
    res.json({ ok: true, lesson: rows[0] });
  } catch (e) { next(e); }
});

// DELETE /api/admin/lessons/:id
r.delete('/lessons/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `DELETE FROM course_lessons WHERE id=$1 RETURNING id, title, course_id`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: '课时不存在' });
    await pool.query(
      `UPDATE courses SET lessons_count = (
         SELECT COUNT(*)::int FROM course_lessons l
          WHERE l.course_id=$1 AND l.is_published=TRUE
       ), updated_at=NOW() WHERE id=$1`, [rows[0].course_id]);
    await logAction(req, 'delete_lesson', 'lesson', req.params.id, { title: rows[0].title });
    res.json({ ok: true, deleted: rows[0] });
  } catch (e) { next(e); }
});

// ============ 学生选课管理 ============

// GET /api/admin/courses/:id/students
r.get('/courses/:id/students', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT e.id, e.status, e.progress, e.enrolled_at, e.updated_at,
              u.email, u.plan_id
         FROM enrollments e JOIN users u ON u.id = e.user_id
        WHERE e.course_id=$1 ORDER BY e.enrolled_at DESC`, [req.params.id]);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

export default r;
