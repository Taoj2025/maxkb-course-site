import { Router } from 'express';
import bcrypt from 'bcrypt';
import { pool } from '../db/pool.js';
import { signToken, authRequired } from '../middleware/auth.js';

const r = Router();

// 密码强度规则（与注册保持一致的下限，但额外要求字母+数字）
function checkPasswordStrength(pw) {
  if (!pw || typeof pw !== 'string') return '密码必填';
  if (pw.length < 8)             return '密码至少 8 位';
  if (pw.length > 72)            return '密码不能超过 72 位（bcrypt 上限）';
  if (!/[A-Za-z]/.test(pw))      return '密码需包含字母';
  if (!/[0-9]/.test(pw))         return '密码需包含数字';
  return null;
}

async function logPasswordChange(userId, changedBy, reason, ip) {
  try {
    await pool.query(
      `INSERT INTO password_changes (user_id, changed_by, reason, ip_address)
       VALUES ($1,$2,$3,$4)`, [userId, changedBy, reason, ip || null]);
  } catch (e) {
    console.error('[auth] 密码变更审计写入失败（不影响改密）:', e.message);
  }
}

// POST /api/auth/register
r.post('/register', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: '邮箱和密码必填' });
    if (password.length < 6)   return res.status(400).json({ error: '密码至少 6 位' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: '邮箱格式不合法' });

    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash) VALUES ($1, $2)
       RETURNING id, email, role, plan_id, status, created_at, token_version`,
      [email.toLowerCase(), hash]
    );
    const user = rows[0];
    const token = signToken(user);
    res.json({ token, user });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: '邮箱已注册' });
    next(e);
  }
});

// POST /api/auth/login
r.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    // 🔍 临时诊断（2027-01-01，排障用，确认后删）：
    //    只记邮箱 + 口令长度 + 口令指纹，不记明文。
    //    用来判断「浏览器自动填充了旧口令」还是「口令被截断/变形」。
    try {
      const { createHash } = await import('node:crypto');
      console.log('[login-diag]', JSON.stringify({
        email: String(email || '').slice(0, 60),
        len: String(password || '').length,
        sha: createHash('sha256').update(String(password || '')).digest('hex').slice(0, 12),
        ua: String(req.headers['user-agent'] || '').slice(0, 40),
      }));
    } catch (e) { /* 诊断失败不影响登录 */ }
    if (!email || !password) return res.status(400).json({ error: '邮箱和密码必填' });

    const { rows } = await pool.query(
      `SELECT id, email, password_hash, role, plan_id, status, token_version FROM users WHERE email=$1`,
      [email.toLowerCase()]
    );
    const user = rows[0];
    // ⚠️ 区分「邮箱不存在」与「密码错误」：
    //    统一报「邮箱或密码错误」会让用户无法判断自己错在哪，
    //    实际排障时只能反复试。邮箱不存在时明确提示。
    if (!user) return res.status(401).json({ error: '该邮箱尚未注册', code: 'NO_SUCH_USER' });
    if (user.status === 'banned') return res.status(403).json({ error: '账户已停用，请联系管理员' });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({
        error: '密码不正确（邮箱已确认存在）',
        code: 'WRONG_PASSWORD',
      });
    }

    await pool.query(`UPDATE users SET last_login_at=NOW() WHERE id=$1`, [user.id]);
    delete user.password_hash;
    const token = signToken(user);
    res.json({ token, user });
  } catch (e) { next(e); }
});

// GET /api/auth/me
r.get('/me', authRequired, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, email, role, plan_id, status, joined_at, upgraded_at, expires_at,
              total_downloads, last_login_at, created_at FROM users WHERE id=$1`,
      [req.user.sub]
    );
    if (!rows[0]) return res.status(404).json({ error: '用户不存在' });
    res.json({ user: rows[0] });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 修改密码
// ══════════════════════════════════════════════════════════

/**
 * POST /api/auth/change-password
 * body: { oldPassword, newPassword }
 *
 * 安全要点：
 *   1) 必须验证**旧密码** —— 防止拿到 token 的人（如 XSS）直接改密码锁死用户
 *   2) 新密码不得与旧密码相同
 *   3) 改密后 token_version +1 → **所有旧 token 立即失效**（含本设备）
 *      返回新 token，让当前设备免登录，其他设备需重新登录
 *   4) 审计写入 password_changes 表
 */
r.post('/change-password', authRequired, async (req, res, next) => {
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
      `SELECT id, email, role, plan_id, status, password_hash FROM users WHERE id=$1`,
      [req.user.sub]
    );
    const user = rows[0];
    if (!user) return res.status(404).json({ error: '用户不存在' });
    if (user.status !== 'active') return res.status(403).json({ error: '账户不可用' });

    const ok = await bcrypt.compare(oldPassword, user.password_hash);
    if (!ok) return res.status(401).json({ error: '旧密码不正确' });

    const hash = await bcrypt.hash(newPassword, 10);

    // token_version +1 → 旧 token 全部失效
    const { rows: upd } = await pool.query(
      `UPDATE users
          SET password_hash = $2,
              token_version  = token_version + 1,
              updated_at     = NOW()
        WHERE id = $1
        RETURNING id, email, role, plan_id, status, token_version`,
      [user.id, hash]
    );
    const updated = upd[0];

    await logPasswordChange(user.id, user.email, 'self_change', req.ip);

    // 签发新 token（含新的 token_version），当前设备免重新登录
    const token = signToken(updated);
    res.json({
      ok: true,
      token,
      user: {
        id: updated.id, email: updated.email, role: updated.role,
        plan_id: updated.plan_id, status: updated.status,
      },
      message: '密码已修改，其他设备的登录状态已失效',
    });
  } catch (e) { next(e); }
});

/**
 * GET /api/auth/password-history
 * 本人的密码变更记录（不含任何密码内容）
 */
r.get('/password-history', authRequired, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT pc.id, pc.changed_by, pc.reason, pc.created_at
         FROM password_changes pc
        WHERE pc.user_id = $1
        ORDER BY pc.created_at DESC
        LIMIT 20`, [req.user.sub]);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

export default r;
