/**
 * 管理员 · 订单管理接口
 *
 * 需求（2027-01-01）：把课程交易从「手动确认模拟」升级为可真实上线的形态。
 *
 * 支付双通道设计：
 *   通道 A · 线上支付（推荐，需商户号）
 *     用户下单 → 生成 pending 订单 → 前端调支付网关 → 网关异步回调
 *     → POST /api/market/webhook/pay 验签改 status → 自动开通 enrollment
 *   通道 B · 线下收款（现有收款码，立即可用）
 *     用户下单 → 生成 pending 订单 + 一对一收款页（带订单号与金额）
 *     → 用户扫码付款 → 管理员核对到账 → POST /api/admin/orders/:orderNo/confirm
 *     → 自动开通 enrollment
 *
 * 两条通道最终都走同一个「开通」动作，保证一致性。
 * 所有写操作记入 admin_logs，可审计。
 */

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
     details ? JSON.stringify(details) : null, req.ip]
  );
}

/**
 * 开通课程：订单标记为已支付 + 建 enrollment + 计数 +1
 * 幂等：已 paid 的订单直接返回，不重复计数。
 *
 * ⚠️ 日志写入必须放在开通之后，且**失败不能影响开通结果**
 *    （admin_logs.ip_address 是 inet 类型，传非法值会抛错；
 *     若日志与开通同事务/同流程，日志挂掉会带崩整个开通）。
 */
async function fulfillOrder(order, payMethod, operator, req) {
  if (order.status === 'paid') {
    return { alreadyPaid: true, orderNo: order.order_no };
  }
  if (order.status !== 'pending') {
    throw Object.assign(new Error(`订单状态为 ${order.status}，不可开通`), { status: 400 });
  }

  await pool.query(
    `UPDATE course_orders SET status='paid', paid_at=NOW(), pay_method=$2, updated_at=NOW()
      WHERE id=$1`, [order.id, payMethod]);

  await pool.query(
    `INSERT INTO enrollments (user_id, course_id)
     VALUES ($1,$2)
     ON CONFLICT (user_id, course_id) DO UPDATE SET status='active', updated_at=NOW()`,
    [order.user_id, order.course_id]);

  await pool.query(
    `UPDATE course_stats SET sales = sales + 1, enrollments = enrollments + 1, updated_at=NOW()
      WHERE course_id=$1`, [order.course_id]);

  // 审计日志：独立 try/catch，日志失败不影响开通结果
  if (operator) {
    try {
      await logAction(req, 'order.fulfill', 'course_order', order.order_no,
        { course_id: order.course_id, amount: order.amount, pay_method: payMethod });
    } catch (logErr) {
      console.error('[admin-orders] 审计日志写入失败（不影响开通）:', logErr.message);
    }
  }

  return { paid: true, orderNo: order.order_no };
}

// ============ 订单列表 ============

/**
 * GET /api/admin/orders
 * query: status(pending|paid|cancelled|refunded) · q(订单号/邮箱/课程) · limit
 */
r.get('/orders', async (req, res, next) => {
  try {
    const { status, q, limit = '100' } = req.query;
    const args = [];
    const conds = [];

    if (status && status !== 'all') {
      args.push(status);
      conds.push(`o.status = $${args.length}`);
    }
    if (q) {
      args.push(`%${String(q).trim()}%`);
      conds.push(`(o.order_no ILIKE $${args.length}
                   OR u.email ILIKE $${args.length}
                   OR c.title ILIKE $${args.length})`);
    }
    args.push(Math.min(Number(limit) || 100, 500));

    const { rows } = await pool.query(
      `SELECT o.order_no, o.amount, o.status, o.pay_method, o.paid_at, o.created_at, o.updated_at,
              u.email AS user_email, u.plan_id AS user_plan,
              c.title AS course_title, c.slug AS course_slug, c.icon AS course_icon,
              c.id AS course_id
         FROM course_orders o
         JOIN users u    ON u.id = o.user_id
         JOIN courses c ON c.id = o.course_id
        ${conds.length ? 'WHERE ' + conds.join(' AND ') : ''}
        ORDER BY (o.status = 'pending') DESC, o.created_at DESC
        LIMIT $${args.length}`, args);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/orders/summary
 * 订单看板指标
 */
r.get('/orders/summary', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status='pending')::int AS pending,
         COUNT(*) FILTER (WHERE status='paid')::int AS paid,
         COUNT(*) FILTER (WHERE status='cancelled')::int AS cancelled,
         COUNT(*) FILTER (WHERE status='refunded')::int AS refunded,
         COALESCE(SUM(amount) FILTER (WHERE status='paid'), 0)::bigint AS revenue_cents,
         COALESCE(SUM(amount) FILTER (WHERE status='pending'), 0)::bigint AS pending_cents
        FROM course_orders`);
    res.json({ ok: true, ...rows[0] });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/orders/:orderNo
 */
r.get('/orders/:orderNo', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.*, u.email AS user_email, c.title AS course_title, c.slug AS course_slug
         FROM course_orders o
         JOIN users u    ON u.id = o.user_id
         JOIN courses c ON c.id = o.course_id
        WHERE o.order_no=$1`, [req.params.orderNo]);
    if (!rows[0]) return res.status(404).json({ error: '订单不存在' });
    res.json({ ok: true, order: rows[0] });
  } catch (e) { next(e); }
});

// ============ 开通 / 退款 ============

/**
 * POST /api/admin/orders/:orderNo/confirm
 * 线下收款核对到账后，管理员确认开通。
 */
r.post('/orders/:orderNo/confirm', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, order_no, user_id, course_id, amount, status FROM course_orders
        WHERE order_no=$1`, [req.params.orderNo]);
    const order = rows[0];
    if (!order) return res.status(404).json({ error: '订单不存在' });

    const result = await fulfillOrder(order, 'offline_manual', req.user.email, req);
    res.json({ ok: true, ...result });
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    next(e);
  }
});

/**
 * POST /api/admin/orders/:orderNo/refund
 * 退款：取消开通 + 订单置 refunded + 计数回退
 */
r.post('/orders/:orderNo/refund', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, order_no, user_id, course_id, amount, status FROM course_orders
        WHERE order_no=$1`, [req.params.orderNo]);
    const order = rows[0];
    if (!order) return res.status(404).json({ error: '订单不存在' });
    if (order.status !== 'paid') {
      return res.status(400).json({ error: `订单状态为 ${order.status}，不可退款` });
    }

    await pool.query(
      `UPDATE course_orders SET status='refunded', updated_at=NOW() WHERE id=$1`, [order.id]);

    // 取消该订单带来的选课（仅当无其他 paid 订单支撑）
    const { rows: others } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM course_orders
        WHERE user_id=$1 AND course_id=$2 AND status='paid'`,
      [order.user_id, order.course_id]);
    if (!others[0].n) {
      await pool.query(
        `UPDATE enrollments SET status='dropped', updated_at=NOW()
          WHERE user_id=$1 AND course_id=$2`, [order.user_id, order.course_id]);
      await pool.query(
        `UPDATE course_stats SET sales = GREATEST(0, sales - 1),
                                  enrollments = GREATEST(0, enrollments - 1),
                                  updated_at=NOW()
          WHERE course_id=$1`, [order.course_id]);
    }

    await logAction(req, 'order.refund', 'course_order', order.order_no,
      { amount: order.amount });

    res.json({ ok: true, refunded: true, orderNo: order.order_no });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/orders/:orderNo/cancel
 * 管理员取消待支付订单
 */
r.post('/orders/:orderNo/cancel', async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      `UPDATE course_orders SET status='cancelled', updated_at=NOW()
        WHERE order_no=$1 AND status='pending'`, [req.params.orderNo]);
    if (!rowCount) return res.status(404).json({ error: '待支付订单不存在或已处理' });
    await logAction(req, 'order.cancel', 'course_order', req.params.orderNo, null);
    res.json({ ok: true, cancelled: true });
  } catch (e) { next(e); }
});

export default r;
