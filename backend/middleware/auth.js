import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';

/**
 * JWT 鉴权中间件：解析 Authorization: Bearer <token>
 * 成功后挂载 req.user = { sub, email, role, plan }
 *
 * ⚠️ token_version 校验（2027-01-01 新增）：
 *   JWT 是无状态的，改密码后旧 token 仍能通过签名校验。
 *   引入 token_version：签发时写入，改密时 +1，
 *   校验时比对 DB 当前值 —— 不一致即视为已失效（401）。
 *   这样「改密」才能真正踢掉其他设备的会话。
 */
export async function authRequired(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: '未登录' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    // token_version 比对（DB 不可达时不阻塞登录，仅记日志）
    try {
      const { rows } = await pool.query(
        `SELECT token_version, status FROM users WHERE id=$1`, [payload.sub]);
      const u = rows[0];
      if (!u) return res.status(401).json({ error: '用户不存在或已注销' });
      if (u.status !== 'active') return res.status(403).json({ error: '账户不可用' });
      const tv = payload.tv ?? 0;
      if ((u.token_version ?? 0) !== tv) {
        return res.status(401).json({ error: '登录状态已失效，请重新登录' });
      }
    } catch (dbErr) {
      // DB 查询失败 ≠ token 无效，放行（避免 DB 抖动导致全站登录崩）
      console.error('[auth] token_version 校验失败，放行:', dbErr.message);
    }

    req.user = payload;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'token 无效或过期' });
  }
}

/**
 * 签发 JWT
 *
 * @param {object} user 需含 id / email / role / plan_id / token_version
 */
export function signToken(user) {
  return jwt.sign(
    {
      sub:  user.id,
      email: user.email,
      role:  user.role  || 'user',
      plan:  user.plan_id || 'free',
      tv:   user.token_version ?? 0,   // token 版本，改密后失效判定用
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}
