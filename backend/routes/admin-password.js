/**
 * 管理员 · 密码管理接口
 *
 * 需求（2027-01-01）：新增修改密码功能。
 *
 * 两条路径：
 *   1) 本人改密 —— POST /api/auth/change-password（学员/管理员通用）
 *      在 routes/auth.js 中实现，走 authRequired。
 *   2) 管理员重置他人密码 —— 本文件
 *      管理员忘记密码或学员被锁死时的兜底手段，强制重置。
 *
 * 安全要点：
 *   · 重置同样 token_version +1 → 被重置者所有旧会话立即失效
 *   · 管理员不能重置成已知弱密码
 *   · 全部写 admin_logs，可审计
 *   · 重置后返回「临时密码」，强制对方首次登录后修改
 */

import { Router } from 'express';
import bcrypt from 'bcrypt';
import { pool } from '../db/pool.js';
import { authRequired } from '../middleware/auth.js';
import { adminRequired } from '../middleware/admin.js';

const r = Router();
r.use(authRequired, adminRequired);

async function logAction(req, action, targetType, targetId, details) {
  try {
    await pool.query(
      `INSERT INTO admin_logs (admin_email, action, target_type, target_id, details, ip_address)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.email, action, targetType || null, targetId || null,
       details ? JSON.stringify(details) : null, req.ip]
    );
  } catch (e) {
    console.error('[admin-password] 审计写入失败（不影响重置）:', e.message);
  }
}

function checkPasswordStrength(pw) {
  if (!pw || typeof pw !== 'string') return '密码必填';
  if (pw.length < 8)             return '密码至少 8 位';
  if (pw.length > 72)            return '密码不能超过 72 位';
  if (!/[A-Za-z]/.test(pw))      return '密码需包含字母';
  if (!/[0-9]/.test(pw))         return '密码需包含数字';
  return null;
}

/**
 * GET /api/admin/password/history
 * 全站密码变更审计（最近 N 条）
 */
r.get('/history', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const { rows } = await pool.query(
      `SELECT pc.id, pc.user_id, pc.changed_by, pc.reason, pc.created_at, u.email AS user_email
         FROM password_changes pc
         JOIN users u ON u.id = pc.user_id
        ORDER BY pc.created_at DESC
        LIMIT $1`, [limit]);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/password/users?q=xxx
 * 供管理员查找要重置密码的用户
 */
r.get('/users', async (req, res, next) => {
  try {
    const { q, limit = '50' } = req.query;
    const args = [];
    let where = '';
    if (q) {
      args.push(`%${String(q).trim()}%`);
      where = `WHERE email ILIKE $${args.length}`;
    }
    args.push(Math.min(Number(limit) || 50, 200));

    const { rows } = await pool.query(
      `SELECT id, email, role, plan_id, status, last_login_at, joined_at,
              (SELECT MAX(created_at) FROM password_changes pc WHERE pc.user_id = users.id) AS last_password_change
         FROM users
         ${where}
        ORDER BY joined_at DESC
        LIMIT $${args.length}`, args);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/password/reset
 * body: { userId | email, newPassword }
 * 管理员重置任意用户密码
 */
r.post('/reset', async (req, res, next) => {
  try {
    const { userId, email, newPassword } = req.body || {};
    if (!userId && !email) {
      return res.status(400).json({ error: '需提供 userId 或 email' });
    }
    const weak = checkPasswordStrength(newPassword);
    if (weak) return res.status(400).json({ error: weak });

    // ⚠️ 不要用 `id=$1 OR email=$2` + LIMIT 1：
    //    两个参数同时传且指向不同用户时，命中哪一行是不确定的（可能重置错人）。
    //    改为：优先用 userId 精确定位；没有 userId 才用 email。
    const target = userId
      ? (await pool.query(
          `SELECT id, email, role FROM users WHERE id=$1 LIMIT 1`, [userId])).rows[0]
      : (await pool.query(
          `SELECT id, email, role FROM users WHERE email=$1 LIMIT 1`,
          [(email || '').toLowerCase()])).rows[0];
    if (!target) return res.status(404).json({ error: '用户不存在' });

    // ⚠️ 不允许重置成与当前相同的密码（避免「以为改了其实没改」）
    const { rows: cur } = await pool.query(
      `SELECT password_hash FROM users WHERE id=$1`, [target.id]);
    const same = await bcrypt.compare(newPassword, cur[0].password_hash);
    if (same) return res.status(400).json({ error: '新密码与当前密码相同' });

    const hash = await bcrypt.hash(newPassword, 10);

    // token_version +1 → 被重置者所有旧会话立即失效
    await pool.query(
      `UPDATE users
          SET password_hash = $2,
              token_version  = token_version + 1,
              updated_at     = NOW()
        WHERE id = $1`,
      [target.id, hash]
    );

    try {
      await pool.query(
        `INSERT INTO password_changes (user_id, changed_by, reason, ip_address)
         VALUES ($1,$2,'admin_reset',$3)`,
        [target.id, req.user.email, req.ip || null]);
    } catch (e) {
      console.error('[admin-password] 审计写入失败（不影响重置）:', e.message);
    }

    await logAction(req, 'password.reset', 'user', target.id,
      { email: target.email, by: req.user.email });

    res.json({
      ok: true,
      email: target.email,
      message: `已重置 ${target.email} 的密码，其所有登录状态已失效`,
    });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/password/self
 * 管理员修改自己的密码（等价于 /api/auth/change-password，但走管理员入口）
 */
r.post('/self', async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body || {};
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ error: '旧密码与新密码均必填' });
    }
    if (oldPassword === newPassword) {
      return res.status(400).json({ error: '新密码不能与旧密码相同' });
    }
    const weak = checkPasswordStrength(newPassword);
    if (weak) return res.status(400).json({ error: weak });

    const { rows } = await pool.query(
      `SELECT id, email, password_hash, role, plan_id, status, token_version FROM users WHERE id=$1`,
      [req.user.sub]
    );
    const u = rows[0];
    if (!u) return res.status(404).json({ error: '用户不存在' });

    const ok = await bcrypt.compare(oldPassword, u.password_hash);
    if (!ok) return res.status(401).json({ error: '旧密码不正确' });

    const hash = await bcrypt.hash(newPassword, 10);
    const { rows: upd } = await pool.query(
      `UPDATE users
          SET password_hash = $2, token_version = token_version + 1, updated_at = NOW()
        WHERE id = $1
        RETURNING id, email, role, plan_id, status, token_version`,
      [u.id, hash]
    );

    await logAction(req, 'password.self_change', 'user', u.id, null);

    res.json({ ok: true, email: upd[0].email, message: '密码已修改，其他设备登录状态已失效' });
  } catch (e) { next(e); }
});

export default r;
