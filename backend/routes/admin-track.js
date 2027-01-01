/**
 * 管理员 · 访问记录统计接口
 *
 * 提供后台看板所需的聚合数据：
 *   · 总览（今日/7日/30日 的访问量、独立用户、观看时长）
 *   · 内容排行（哪些课时最受欢迎 / 哪些是死角）
 *   · 用户明细（谁看了什么、看了多久）
 *   · 日趋势曲线
 */

import { Router } from 'express';
import { pool } from '../db/pool.js';
import { authRequired } from '../middleware/auth.js';
import { adminRequired } from '../middleware/admin.js';

const r = Router();
r.use(authRequired, adminRequired);

/**
 * GET /api/admin/track/overview?days=7
 * 总览指标
 */
r.get('/overview', async (req, res, next) => {
  try {
    const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90);

    const { rows: tot } = await pool.query(
      `SELECT
         COUNT(*)::int AS total_events,
         COUNT(DISTINCT user_id)::int AS unique_users,
         COUNT(*) FILTER (WHERE is_guest)::int AS guest_events,
         COALESCE(SUM(duration_sec),0)::bigint AS total_seconds,
         COUNT(*) FILTER (WHERE event_type='content_complete')::int AS completes,
         COUNT(*) FILTER (WHERE event_type='purchase')::int AS purchases,
         COUNT(*) FILTER (WHERE event_type='enroll')::int AS enrolls
        FROM access_logs
        WHERE created_at >= NOW() - ($1 || ' days')::interval`,
      [days]);

    const { rows: today } = await pool.query(
      `SELECT COUNT(*)::int AS events,
              COUNT(DISTINCT user_id)::int AS users,
              COALESCE(SUM(duration_sec),0)::bigint AS seconds
         FROM access_logs WHERE created_at >= CURRENT_DATE`);

    const { rows: prev } = await pool.query(
      `SELECT COUNT(*)::int AS events FROM access_logs
        WHERE created_at >= NOW() - ($1 || ' days')::interval
          AND created_at <  NOW() - ($2 || ' days')::interval`,
      [days, days]);

    // 环比
    const cur = tot[0].total_events || 0;
    const old = prev[0].events || 0;
    const delta = old > 0 ? Math.round((cur - old) / old * 100) : (cur > 0 ? 100 : 0);

    res.json({
      ok: true,
      days,
      overview: {
        totalEvents: cur,
        uniqueUsers: tot[0].unique_users,
        guestEvents: tot[0].guest_events,
        totalSeconds: Number(tot[0].total_seconds),
        completes: tot[0].completes,
        purchases: tot[0].purchases,
        enrolls: tot[0].enrolls,
        deltaPercent: delta,
      },
      today: {
        events: today[0].events,
        users: today[0].users,
        seconds: Number(today[0].seconds),
      },
    });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/track/trend?days=14
 * 日趋势
 */
r.get('/trend', async (req, res, next) => {
  try {
    const days = Math.min(Math.max(Number(req.query.days) || 14, 1), 90);
    const { rows } = await pool.query(
      `SELECT DATE(created_at) AS d,
              COUNT(*)::int AS events,
              COUNT(DISTINCT user_id)::int AS users,
              COALESCE(SUM(duration_sec),0)::bigint AS seconds
         FROM access_logs
        WHERE created_at >= NOW() - ($1 || ' days')::interval
        GROUP BY DATE(created_at)
        ORDER BY d`, [days]);

    // 补齐空缺日期
    const map = Object.fromEntries(rows.map(r => [r.d.toISOString().slice(0, 10), r]));
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const key = dt.toISOString().slice(0, 10);
      const hit = map[key];
      out.push({
        date: key,
        events: hit ? hit.events : 0,
        users: hit ? hit.users : 0,
        seconds: hit ? Number(hit.seconds) : 0,
      });
    }
    res.json({ ok: true, items: out });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/track/content?sort=views|seconds&limit=20
 * 内容维度排行（哪些内容受欢迎 / 哪些是死角）
 */
r.get('/content', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const { rows } = await pool.query(
      `SELECT l.id AS lesson_id, l.title AS lesson_title, l.sort_order,
              c.id AS course_id, c.title AS course_title, c.icon,
              COUNT(*) FILTER (WHERE al.event_type='content_view')::int AS views,
              COUNT(*) FILTER (WHERE al.event_type='content_complete')::int AS completes,
              COUNT(DISTINCT al.user_id) FILTER (WHERE al.user_id IS NOT NULL)::int AS learners,
              COALESCE(SUM(al.duration_sec),0)::bigint AS seconds
         FROM access_logs al
         JOIN course_lessons l ON l.id = al.lesson_id
         JOIN courses c ON c.id = al.course_id
        WHERE al.created_at >= NOW() - '30 days'::interval
        GROUP BY l.id, l.title, l.sort_order, c.id, c.title, c.icon
        ORDER BY views DESC, seconds DESC
        LIMIT $1`, [limit]);

    // 内容完备度对比：看了但没完成 → 死角
    const items = rows.map(r => ({
      lessonId: r.lesson_id,
      lessonTitle: r.lesson_title,
      courseId: r.course_id,
      courseTitle: r.course_title,
      icon: r.icon,
      views: r.views,
      completes: r.completes,
      learners: r.learners,
      seconds: Number(r.seconds),
      completionRate: r.views > 0 ? Math.round(r.completes / r.views * 100) : 0,
    }));

    // 找出「有内容但没人看」的课时（死角）
    const { rows: cold } = await pool.query(
      `SELECT l.id AS lesson_id, l.title AS lesson_title, c.title AS course_title
         FROM course_lessons l
         JOIN courses c ON c.id = l.course_id
         JOIN course_lesson_contents cc ON cc.lesson_id = l.id
        WHERE l.is_published = TRUE
          AND NOT EXISTS (SELECT 1 FROM access_logs al
                           WHERE al.lesson_id = l.id
                             AND al.created_at >= NOW() - '30 days'::interval)
        ORDER BY c.sort_order, l.sort_order
        LIMIT 20`);

    res.json({
      ok: true,
      items,
      coldLessons: cold.map(c => ({
        lessonId: c.lesson_id, lessonTitle: c.lesson_title, courseTitle: c.course_title,
      })),
    });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/track/users?q=xxx&limit=50
 * 用户维度明细（谁看了什么）
 */
r.get('/users', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
    const { rows } = await pool.query(
      `SELECT u.id, u.email, u.plan_id, u.role, u.joined_at,
              COUNT(al.id)::int AS events,
              COALESCE(SUM(al.duration_sec),0)::bigint AS seconds,
              COUNT(DISTINCT al.lesson_id)::int AS lessons,
              MAX(al.created_at) AS last_active
         FROM access_logs al
         JOIN users u ON u.id = al.user_id
        WHERE al.created_at >= NOW() - '30 days'::interval
        GROUP BY u.id, u.email, u.plan_id, u.role, u.joined_at
        ORDER BY seconds DESC, events DESC
        LIMIT $1`, [limit]);

    res.json({
      ok: true,
      items: rows.map(r => ({
        id: r.id, email: r.email, plan_id: r.plan_id, role: r.role,
        joined_at: r.joined_at, events: r.events,
        seconds: Number(r.seconds), lessons: r.lessons,
        lastActive: r.last_active,
      })),
    });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/track/logs?userId=&eventType=&limit=100
 * 明细流水（可按用户/事件类型过滤）
 */
r.get('/logs', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const args = [];
    const conds = [];
    if (req.query.userId)   { args.push(req.query.userId);   conds.push(`al.user_id = $${args.length}`); }
    if (req.query.eventType){ args.push(req.query.eventType); conds.push(`al.event_type = $${args.length}`); }
    if (req.query.courseId) { args.push(req.query.courseId); conds.push(`al.course_id = $${args.length}`); }
    args.push(limit);

    const { rows } = await pool.query(
      `SELECT al.id, al.event_type, al.content_type, al.duration_sec, al.is_guest,
              al.device, al.referrer, al.created_at, al.meta,
              u.email, c.title AS course_title, l.title AS lesson_title
         FROM access_logs al
         LEFT JOIN users u ON u.id = al.user_id
         LEFT JOIN courses c ON c.id = al.course_id
         LEFT JOIN course_lessons l ON l.id = al.lesson_id
        ${conds.length ? 'WHERE ' + conds.join(' AND ') : ''}
        ORDER BY al.created_at DESC
        LIMIT $${args.length}`, args);

    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/track/leads-export
 * 导出留资明细（CSV）
 * —— 补 2026-12-31 遗留缺口：看板能看能改状态，但没有导出
 */
r.get('/leads-export', async (req, res, next) => {
  try {
    const { status, source } = req.query;
    const args = [];
    const conds = [];
    if (status && status !== 'all') { args.push(status); conds.push(`status = $${args.length}`); }
    if (source && source !== 'all') { args.push(source); conds.push(`source = $${args.length}`); }
    const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';

    const { rows } = await pool.query(
      `SELECT created_at, name, email, phone, company, intent, budget,
              source, status, note, visitor_id
         FROM chat_leads ${where}
        ORDER BY created_at DESC LIMIT 20000`, args);

    const esc = (v) => {
      const s = v == null ? '' : String(v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const header = '时间,姓名,邮箱,电话,公司,意向,预算,来源,状态,备注,访客ID';
    const lines = rows.map(r => [
      r.created_at ? new Date(r.created_at).toLocaleString('zh-CN', { hour12: false }) : '',
      r.name, r.email, r.phone, r.company, r.intent, r.budget,
      r.source, r.status, r.note, r.visitor_id,
    ].map(esc).join(','));

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="leads.csv"');
    res.send('\ufeff' + [header, ...lines].join('\n'));
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/track/export?days=30&format=csv
 * 导出明细（CSV）
 */
r.get('/export', async (req, res, next) => {
  try {
    const days = Math.min(Math.max(Number(req.query.days) || 30, 1), 365);
    const { rows } = await pool.query(
      `SELECT al.created_at, u.email, al.event_type, al.content_type,
              c.title AS course_title, l.title AS lesson_title,
              al.duration_sec, al.is_guest, al.device
         FROM access_logs al
         LEFT JOIN users u ON u.id = al.user_id
         LEFT JOIN courses c ON c.id = al.course_id
         LEFT JOIN course_lessons l ON l.id = al.lesson_id
        WHERE al.created_at >= NOW() - ($1 || ' days')::interval
        ORDER BY al.created_at DESC
        LIMIT 50000`, [days]);

    const esc = (v) => {
      const s = v == null ? '' : String(v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const header = '时间,用户邮箱,事件类型,内容形态,课程,课时,时长秒,是否游客,设备';
    const lines = rows.map(r => [
      r.created_at.toISOString(), r.email || '(游客)', r.event_type,
      r.content_type || '', r.course_title || '', r.lesson_title || '',
      r.duration_sec, r.is_guest ? '是' : '否', r.device || '',
    ].map(esc).join(','));

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition',
      `attachment; filename="access-logs-${days}d.csv"`);
    res.send('﻿' + [header, ...lines].join('\n'));
  } catch (e) { next(e); }
});

export default r;
