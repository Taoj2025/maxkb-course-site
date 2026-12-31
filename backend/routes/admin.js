import { Router } from 'express';
import { pool } from '../db/pool.js';
import { authRequired } from '../middleware/auth.js';
import { adminRequired } from '../middleware/admin.js';

const r = Router();
r.use(authRequired, adminRequired);

async function logAction(req, action, targetType, targetId, details) {
  await pool.query(
    `INSERT INTO admin_logs (admin_email, action, target_type, target_id, details, ip_address)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [req.user.email, action, targetType || null, targetId || null,
     details || null, req.ip]
  );
}

// GET /api/admin/users?page=&size=&q=
r.get('/users', async (req, res, next) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page || '1'));
    const size  = Math.min(100, Math.max(1, parseInt(req.query.size || '20')));
    const offset = (page - 1) * size;
    const q = req.query.q;
    const args = [];
    let where = '';
    if (q) { args.push(`%${q}%`); where = 'WHERE email ILIKE $1'; }
    const { rows } = await pool.query(
      `SELECT id, email, role, plan_id, status, joined_at, upgraded_at, expires_at,
              total_downloads, last_login_at, created_at FROM users ${where}
       ORDER BY created_at DESC LIMIT ${size} OFFSET ${offset}`, args);
    const { rows: cnt } = await pool.query(`SELECT COUNT(*)::int AS n FROM users ${where}`, args);
    res.json({ items: rows, total: cnt[0].n, page, size });
  } catch (e) { next(e); }
});

// POST /api/admin/users/:id/upgrade  body: { plan }
r.post('/users/:id/upgrade', async (req, res, next) => {
  try {
    const { plan } = req.body || {};
    if (!['free', 'standard', 'flagship'].includes(plan)) {
      return res.status(400).json({ error: 'plan 必须是 free/standard/flagship' });
    }
    const expires = plan === 'free' ? null
      : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    const { rows } = await pool.query(
      `UPDATE users SET plan_id=$1, upgraded_at=NOW(), expires_at=$2 WHERE id=$3 RETURNING *`,
      [plan, expires, req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: '用户不存在' });
    await logAction(req, 'upgrade_user', 'user', req.params.id, { plan });
    res.json({ user: rows[0] });
  } catch (e) { next(e); }
});

// POST /api/admin/users/:id/downgrade  （强制降到 free）
r.post('/users/:id/downgrade', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `UPDATE users SET plan_id='free', upgraded_at=NOW(), expires_at=NULL WHERE id=$1 RETURNING *`,
      [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: '用户不存在' });
    await logAction(req, 'downgrade_user', 'user', req.params.id);
    res.json({ user: rows[0] });
  } catch (e) { next(e); }
});

// POST /api/admin/users/:id/ban
r.post('/users/:id/ban', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `UPDATE users SET status='banned' WHERE id=$1 RETURNING id, email, status`,
      [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: '用户不存在' });
    await logAction(req, 'ban_user', 'user', req.params.id);
    res.json({ user: rows[0] });
  } catch (e) { next(e); }
});

// POST /api/admin/users/:id/unban
r.post('/users/:id/unban', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `UPDATE users SET status='active' WHERE id=$1 RETURNING id, email, status`,
      [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: '用户不存在' });
    await logAction(req, 'unban_user', 'user', req.params.id);
    res.json({ user: rows[0] });
  } catch (e) { next(e); }
});

// GET /api/admin/stats
r.get('/stats', async (_req, res, next) => {
  try {
    const [totals, byPlan, downloads, recent, newArticles] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS n FROM users`),
      pool.query(`SELECT plan_id, COUNT(*)::int AS n FROM users GROUP BY plan_id`),
      pool.query(`SELECT COUNT(*)::int AS n FROM downloads`),
      pool.query(`SELECT COUNT(*)::int AS n FROM contact_messages WHERE status='new'`),
      pool.query(`SELECT COUNT(*)::int AS n FROM articles WHERE is_published=true`),
    ]);
    const planMap = Object.fromEntries(byPlan.rows.map(r => [r.plan_id, r.n]));
    const revenue = (planMap.standard || 0) * 99 + (planMap.flagship || 0) * 299;
    res.json({
      total_users:            totals.rows[0].n,
      plan_distribution:      planMap,
      total_downloads:        downloads.rows[0].n,
      new_messages:           recent.rows[0].n,
      published_articles:     newArticles.rows[0].n,
      estimated_revenue_yuan: revenue,
    });
  } catch (e) { next(e); }
});

// GET /api/admin/logs?limit=50
r.get('/logs', async (req, res, next) => {
  try {
    const limit = Math.min(200, parseInt(req.query.limit || '50'));
    const { rows } = await pool.query(
      `SELECT * FROM admin_logs ORDER BY created_at DESC LIMIT $1`, [limit]);
    res.json({ items: rows });
  } catch (e) { next(e); }
});

// ============ 智能体 · 留资看板（2026-12-31）============

// GET /api/admin/leads?status=&limit=
// 商业化页 + 智能体对话产生的留资，均落在 chat_leads 表
r.get('/leads', async (req, res, next) => {
  try {
    const limit = Math.min(200, parseInt(req.query.limit || '50'));
    const { status, source } = req.query;
    const args = [];
    const conds = [];
    if (status && status !== 'all') { args.push(status); conds.push(`status = $${args.length}`); }
    if (source && source !== 'all') { args.push(source); conds.push(`source = $${args.length}`); }
    const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
    args.push(limit);
    const { rows } = await pool.query(
      `SELECT id, visitor_id, session_id, name, email, phone, company,
              intent, budget, note, source, status, created_at
         FROM chat_leads ${where}
        ORDER BY created_at DESC LIMIT $${args.length}`, args);
    res.json({ items: rows });
  } catch (e) { next(e); }
});

// GET /api/admin/chat-stats
// 智能体运行侧指标 —— 重点看「兜底激活面」，而不只是总量
r.get('/chat-stats', async (_req, res, next) => {
  try {
    const [sessions, messages, fallback, memories, leadStats, intents] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS n FROM chat_sessions`),
      pool.query(`SELECT COUNT(*)::int AS n FROM chat_messages WHERE role='user'`),
      pool.query(`SELECT COUNT(*)::int AS n FROM chat_messages WHERE is_fallback=true`),
      pool.query(`SELECT COUNT(*)::int AS n FROM chat_memories`),
      pool.query(`SELECT status, COUNT(*)::int AS n FROM chat_leads GROUP BY status`),
      pool.query(`SELECT intent, COUNT(*)::int AS n FROM chat_leads WHERE intent IS NOT NULL GROUP BY intent ORDER BY n DESC`),
    ]);
    const userMsgs = messages.rows[0].n;
    const fb = fallback.rows[0].n;
    res.json({
      total_sessions:      sessions.rows[0].n,
      user_messages:      userMsgs,
      fallback_messages:  fb,
      fallback_rate:      userMsgs ? +(fb / userMsgs * 100).toFixed(2) : 0,
      long_term_memories: memories.rows[0].n,
      leads_by_status:    Object.fromEntries(leadStats.rows.map(r => [r.status, r.n])),
      leads_by_intent:    intents.rows.map(r => ({ intent: r.intent, n: r.n })),
    });
  } catch (e) { next(e); }
});

// POST /api/admin/leads/:id/status  body: { status }
r.post('/leads/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['new', 'contacted', 'converted', 'archived'].includes(status)) {
      return res.status(400).json({ error: 'status 必须是 new/contacted/converted/archived' });
    }
    const { rows } = await pool.query(
      `UPDATE chat_leads SET status=$1 WHERE id=$2 RETURNING id, name, status`,
      [status, req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: '留资不存在' });
    await logAction(req, 'update_lead_status', 'lead', req.params.id, { status });
    res.json({ lead: rows[0] });
  } catch (e) { next(e); }
});

export default r;
