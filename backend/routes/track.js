/**
 * 用户访问记录路由
 *
 * 需求（2027-01-01）：用户访问记录也要有。
 *
 * 用途：
 *   1) 运营分析 —— 哪些内容受欢迎、哪些是死角
 *   2) 学习佐证 —— 观看时长印证「完成」不是随手点
 *   3) 版权追溯 —— 内容被谁看过
 *
 * 设计要点：
 *   · 前端**批量上报**（攒够一批或定时发送），不是每个事件一个请求
 *   · 游客（未登录）也要能记 → user_id 可空
 *   · 心跳类事件带时长，服务端累加到 user_lesson_access
 *   · 事件类型用白名单校验（不靠字符串猜）
 */

import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';

const r = Router();

const ALLOWED_EVENTS = new Set([
  'page_view', 'content_view', 'content_complete',
  'video_play', 'video_progress', 'doc_read',
  'link_click', 'download',
  'enroll', 'purchase', 'login', 'logout',
]);

/** 单次上报最多接受多少事件（防刷） */
const MAX_BATCH = 50;
/** 单条时长上限（秒）—— 超过按 1 小时截断 */
const MAX_DURATION = 3600;

/** 解析当前用户（可空 —— 游客也要能记） */
async function currentUser(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await pool.query(
      `SELECT id, email, role, plan_id FROM users WHERE id=$1 AND status='active'`,
      [payload.sub]);
    return rows[0] || null;
  } catch (e) { return null; }
}

/**
 * 判断设备类型（桌面 / 移动）
 */
function detectDevice(ua) {
  if (!ua) return 'unknown';
  if (/Mobile|Android|iPhone|iPad|iPod|Windows Phone/i.test(ua)) return 'mobile';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua)) return 'tablet';
  return 'desktop';
}

// ══════════════════════════════════════════════════════════
// 1. 上报访问事件
// ══════════════════════════════════════════════════════════

/**
 * POST /api/track
 * body: {
 *   events: [ { type, courseId, lessonId, contentType, duration, meta } ],
 *   context: { page, referrer, device }
 * }
 */
r.post('/', async (req, res, next) => {
  try {
    const user = await currentUser(req);
    const body = req.body || {};
    const events = Array.isArray(body.events) ? body.events.slice(0, MAX_BATCH) : [];
    if (!events.length) return res.json({ ok: true, accepted: 0 });

    const ctx = body.context || {};
    const ua = req.headers['user-agent'] || '';
    const device = ctx.device || detectDevice(ua);
    const referrer = ctx.referrer || req.headers.referer || null;

    // 校验并组装
    const rows = [];
    for (const ev of events) {
      if (!ev || !ALLOWED_EVENTS.has(ev.type)) continue;

      let courseId = ev.courseId || null;
      let lessonId = ev.lessonId || null;
      let contentType = ev.contentType || null;

      // ★ 交叉校验：lessonId 必须在库中存在，且与 courseId 匹配
      //   （前端传错或伪造时不能写入脏数据）
      if (lessonId) {
        const { rows: lr } = await pool.query(
          `SELECT l.id, l.course_id, cc.content_type
             FROM course_lessons l
             LEFT JOIN course_lesson_contents cc ON cc.lesson_id = l.id
            WHERE l.id = $1`, [lessonId]);
        if (!lr[0]) { lessonId = null; }
        else {
          courseId = lr[0].course_id;
          contentType = contentType || lr[0].content_type || null;
        }
      }
      if (courseId) {
        const { rows: cr } = await pool.query(
          `SELECT id FROM courses WHERE id = $1`, [courseId]);
        if (!cr[0]) courseId = null;
      }

      const duration = Math.max(0, Math.min(Number(ev.duration) || 0, MAX_DURATION));
      rows.push([
        user?.id || null,
        ev.type,
        courseId,
        lessonId,
        contentType,
        JSON.stringify(ev.meta || {}),
        duration,
        !user,
        req.ip || null,
        ua ? String(ua).slice(0, 500) : null,
        device,
        referrer ? String(referrer).slice(0, 500) : null,
      ]);
    }
    if (!rows.length) return res.json({ ok: true, accepted: 0 });

    // 批量插入
    // ⚠️ 占位符必须**跨行连续编号**（$1..$N），不能每行都从 $1 重新开始；
    //    且 created_at 用 NOW() 需作为独立值，不能与 VALUES 里的行拼在一起。
    // ⚠️ 两个坑：
    //   1) 多行 VALUES 写法是 `VALUES (row1), (row2)` ——
    //      created_at 用列默认值，不要在 VALUES 里跟 NOW()（会被当成第二行）
    //   2) ★ 参数里有大量 NULL（user_id / course_id / ip…）时，
    //      Postgres 无法推断 $1 的类型 → "could not determine data type of parameter $1"。
    //      必须给每个占位符**显式加类型转换**。
    const TYPES = ['uuid', 'text', 'uuid', 'uuid', 'text', 'jsonb',
                   'integer', 'boolean', 'inet', 'text', 'text', 'text'];
    let idx = 1;
    const placeholders = rows.map(() => {
      const ph = TYPES.map((t) => '$' + (idx++) + '::' + t).join(',');
      return `(${ph})`;
    }).join(',');
    const flat = rows.flat();
    await pool.query(
      `INSERT INTO access_logs
         (user_id, event_type, course_id, lesson_id, content_type, meta,
          duration_sec, is_guest, ip_address, user_agent, device, referrer)
       VALUES ${placeholders}`, flat);

    // 汇总到 user_lesson_access（观看时长、断点、访问次数）
    const agg = new Map();
    for (const row of rows) {
      const [, type, , lid, , , duration] = row;
      if (!lid || !user) continue;
      if (!['video_progress', 'doc_read', 'content_view', 'content_complete'].includes(type)) continue;
      const key = lid;
      if (!agg.has(key)) agg.set(key, { views: 0, seconds: 0, complete: false, position: null });
      const a = agg.get(key);
      if (type === 'content_view') a.views += 1;
      if (type === 'content_complete') a.complete = true;
      a.seconds += duration;
      if (row[5] && row[5] !== '{}') {
        try {
          const m = JSON.parse(row[5]);
          if (m.position !== undefined && m.position !== null) a.position = String(m.position).slice(0, 200);
        } catch (e) { /* ignore */ }
      }
    }
    for (const [lid, a] of agg.entries()) {
      await pool.query(
        `INSERT INTO user_lesson_access
           (user_id, lesson_id, first_viewed_at, last_viewed_at, view_count,
            total_seconds, last_position, updated_at)
         VALUES ($1,$2,NOW(),NOW(),$3,$4,$5,NOW())
         ON CONFLICT (user_id, lesson_id) DO UPDATE SET
           last_viewed_at = NOW(),
           view_count = user_lesson_access.view_count + EXCLUDED.view_count,
           total_seconds = user_lesson_access.total_seconds + EXCLUDED.total_seconds,
           last_position = COALESCE(EXCLUDED.last_position, user_lesson_access.last_position),
           updated_at = NOW()`,
        [user.id, lid, a.views, a.seconds, a.position]);
    }

    // 日汇总（异步攒批，用 ON CONFLICT 累加）
    for (const row of rows) {
      const [uid, type, cid, lid, ctype, , duration] = row;
      // ⚠️ 占位符必须与参数数组**一一对应**：
      //    这里 stat_date 用 CURRENT_DATE（不占位），user_id 起才从 $1 开始。
      //    之前写成 $2..$7 且少一个参数 → 报 "syntax error at or near NOW" /
      //    "could not determine data type"（参数个数与占位符不匹配时 Postgres 会这样报错）
      await pool.query(
        `INSERT INTO access_daily_stats
           (stat_date, user_id, event_type, content_type, lesson_id,
            event_count, total_duration_sec, unique_users, updated_at)
         VALUES (CURRENT_DATE, $1::uuid, $2::text, $3::text, $4::uuid, 1, $5::integer, $6::integer, NOW())
         ON CONFLICT (stat_date,
                      COALESCE(user_id, '00000000-0000-0000-0000-000000000000'::uuid),
                      event_type, content_type,
                      COALESCE(lesson_id, '00000000-0000-0000-0000-000000000000'::uuid))
         DO UPDATE SET
           event_count = access_daily_stats.event_count + 1,
           total_duration_sec = access_daily_stats.total_duration_sec + EXCLUDED.total_duration_sec,
           updated_at = NOW()`,
        [uid, type, ctype || 'all', lid, duration, uid ? 1 : 0]);
    }

    res.json({ ok: true, accepted: rows.length });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 2. 学员端查询自己的访问记录
// ══════════════════════════════════════════════════════════

/**
 * GET /api/track/me
 * 我的访问统计：总时长、访问课时数、最近记录
 */
r.get('/me', async (req, res, next) => {
  try {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: '未登录' });

    const { rows: agg } = await pool.query(
      `SELECT
         COALESCE(SUM(a.total_seconds),0)::int AS total_seconds,
         COUNT(*)::int AS lessons_visited
        FROM user_lesson_access a WHERE a.user_id=$1`, [user.id]);

    const { rows: recent } = await pool.query(
      `SELECT al.event_type, al.content_type, al.duration_sec, al.created_at,
              l.title AS lesson_title, c.title AS course_title
         FROM access_logs al
         LEFT JOIN course_lessons l ON l.id = al.lesson_id
         LEFT JOIN courses c ON c.id = al.course_id
        WHERE al.user_id = $1
        ORDER BY al.created_at DESC
        LIMIT 50`, [user.id]);

    res.json({
      ok: true,
      stats: {
        totalSeconds: agg[0].total_seconds,
        lessonsVisited: agg[0].lessons_visited,
      },
      items: recent,
    });
  } catch (e) { next(e); }
});

/**
 * GET /api/track/lesson/:lessonId
 * 某课时的我的访问情况（断点续学）
 */
r.get('/lesson/:lessonId', async (req, res, next) => {
  try {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: '未登录' });

    const { rows } = await pool.query(
      `SELECT first_viewed_at, last_viewed_at, view_count, total_seconds, last_position
         FROM user_lesson_access WHERE user_id=$1 AND lesson_id=$2`,
      [user.id, req.params.lessonId]);
    res.json({ ok: true, access: rows[0] || null });
  } catch (e) { next(e); }
});

export default r;
