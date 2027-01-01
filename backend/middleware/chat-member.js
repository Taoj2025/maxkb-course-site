/**
 * 智能体会员门禁中间件
 *
 * 需求（2027-01-01）：「智能体功能只有会员账号可以用」。
 *
 * 判定规则：
 *   未登录          → 401 NEED_LOGIN
 *   已登录但非会员  → 403 NEED_MEMBERSHIP
 *   会员（standard 及以上）→ 放行
 *
 * ⚠️ 后端强制：前端隐藏只是体验，不是安全边界。
 *    游客/免费用户直接调 API 也拿不到智能体回复。
 *
 * 可访问的最低等级由 MIN_PLAN 决定（默认 standard）。
 */

import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';

const PLAN_LEVEL = { free: 0, standard: 1, flagship: 2 };

/** 智能体要求的最低会员等级 */
export const MIN_PLAN = 'standard';

/**
 * @param {string} minPlan 最低等级，默认 standard
 */
export function memberRequired(minPlan = MIN_PLAN) {
  return async function (req, res, next) {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) {
      return res.status(401).json({
        error: '智能体咨询仅向会员开放，请先登录',
        error_code: 'NEED_LOGIN',
        required_plan: minPlan,
      });
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (e) {
      return res.status(401).json({
        error: '登录状态已失效，请重新登录',
        error_code: 'NEED_LOGIN',
        required_plan: minPlan,
      });
    }

    try {
      const { rows } = await pool.query(
        `SELECT id, email, role, plan_id, status FROM users WHERE id=$1`, [payload.sub]);
      const u = rows[0];
      if (!u || u.status !== 'active') {
        return res.status(403).json({
          error: '账户不可用',
          error_code: 'ACCOUNT_UNAVAILABLE',
          required_plan: minPlan,
        });
      }

      const userLevel = PLAN_LEVEL[u.plan_id] ?? 0;
      const needLevel = PLAN_LEVEL[minPlan] ?? 1;

      // 管理员不受会员等级限制（运营需要随时能查日志/测功能）
      if (u.role !== 'admin' && userLevel < needLevel) {
        return res.status(403).json({
          error: '智能体咨询是会员专属功能，升级会员即可使用',
          error_code: 'NEED_MEMBERSHIP',
          required_plan: minPlan,
          current_plan: u.plan_id,
        });
      }

      req.user = payload;
      req.member = { id: u.id, email: u.email, plan_id: u.plan_id, role: u.role };
      next();
    } catch (e) {
      // DB 异常不放行（智能体会消耗 API 额度，宁可拒绝也不要漏）
      console.error('[chat-member] 会员校验失败:', e.message);
      return res.status(503).json({
        error: '服务暂时不可用，请稍后再试',
        error_code: 'SERVICE_UNAVAILABLE',
      });
    }
  };
}

/**
 * 只判断「是否可访问智能体」，不拦截 —— 用于 /status 等探测接口
 */
export async function checkMemberAccess(token) {
  if (!token) return { ok: false, code: 'NEED_LOGIN' };
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await pool.query(
      `SELECT id, role, plan_id, status FROM users WHERE id=$1`, [payload.sub]);
    const u = rows[0];
    if (!u || u.status !== 'active') return { ok: false, code: 'ACCOUNT_UNAVAILABLE' };
    if (u.role === 'admin') return { ok: true, plan: u.plan_id };
    if ((PLAN_LEVEL[u.plan_id] ?? 0) < (PLAN_LEVEL[MIN_PLAN] ?? 1)) {
      return { ok: false, code: 'NEED_MEMBERSHIP', current_plan: u.plan_id };
    }
    return { ok: true, plan: u.plan_id };
  } catch (e) {
    return { ok: false, code: 'NEED_LOGIN' };
  }
}
