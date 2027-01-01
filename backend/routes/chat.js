/**
 * 智能体聊天路由
 *
 * POST /api/chat/message     发送消息（核心）
 * GET  /api/chat/sessions    列出访客会话
 * GET  /api/chat/memories    查看访客长期记忆
 * DELETE /api/chat/memories  清除访客长期记忆（隐私）
 * POST /api/chat/lead        提交留资
 * GET  /api/chat/leads       管理端列出留资（需 admin token）
 *
 * ⚠️ 失败路径不静默：AI 调用异常时返回 502 + 明确 error_code，
 *    前端据此显示「暂时不可用」而不是伪造一条助手回复。
 */

import { Router } from 'express';
import { pool } from '../db/pool.js';
import { respond, detectCommercialIntent } from '../services/agent.js';
import { ensureSession, saveMessage, ensureSessionTitle, listMemories, clearMemories, createLead } from '../services/memory.js';
import { AI_MODEL, isAiConfigured } from '../services/ai.js';
import { memberRequired, checkMemberAccess, MIN_PLAN } from '../middleware/chat-member.js';

const r = Router();

const chatLimiter = require_limiter(30);
const leadLimiter = require_limiter(5, '提交过于频繁，请稍后再试');

function require_limiter(MAX, msg) {
  // 聊天限流：每 IP 每分钟 30 条，防止刷 API 额度
  // 留资限流：每 IP 每分钟 5 条（留资是人工跟进的动作，刷多了是噪音）
  const buckets = new Map();
  const WINDOW = 60_000;
  const errMsg = msg || '对话过于频繁，请稍后再试';
  return (req, res, next) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    let b = buckets.get(ip);
    if (!b || now - b.start > WINDOW) {
      b = { start: now, count: 0 };
      buckets.set(ip, b);
    }
    b.count++;
    if (b.count > MAX) {
      return res.status(429).json({ error: errMsg, error_code: 'RATE_LIMITED' });
    }
    // 顺手清理过期桶，防止 Map 无限增长
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (now - v.start > WINDOW) buckets.delete(k);
    }
    next();
  };
}

/**
 * 解析本次请求的 visitorId 作用域。
 *
 * ⚠️ 2027-01-01 修：原来直接信任客户端传来的 visitorId（前端 localStorage
 *    里一个随机串）。后果是任何付费会员都能：
 *      · 传别人的 visitorId → 列出/读取别人的会话
 *      · 传别人的 visitorId → 删除别人的长期记忆
 *      · 直接传任意 session id → 读该会话的全部消息（这条连 visitorId 都没校验）
 *    现在归属权以登录身份为准：会员只能访问自己名下的数据。
 *
 * 客户端传的 visitorId 一律忽略（不报错，避免打断正在进行的会话）。
 */
function scopedVisitorId(req) {
  return `u:${req.member.id}`;
}

// ---------- 核心：发送消息 ----------
// ⚠️ 会员门禁（2027-01-01）：智能体仅会员可用，后端强制
r.post('/message', memberRequired(), chatLimiter, async (req, res, next) => {
  try {
    const { sessionId, message, pagePath = null } = req.body || {};

    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: '消息内容不能为空', error_code: 'BAD_REQUEST' });
    }
    if (String(message).length > 4000) {
      return res.status(400).json({ error: '单条消息过长（上限 4000 字）', error_code: 'TOO_LONG' });
    }
    if (!isAiConfigured()) {
      return res.status(503).json({
        error: '智能体服务未配置（MINIMAX_API_KEY 缺失）',
        error_code: 'AI_NOT_CONFIGURED',
      });
    }

    const uid = scopedVisitorId(req);
    const sid = await ensureSession({ visitorId: uid, sessionId, source: 'widget', pagePath });

    // 用户消息入库
    await saveMessage({ sessionId: sid, role: 'user', content: String(message).trim() });
    await ensureSessionTitle(sid, message);

    // 调用智能体（失败 → 明确报错，不伪造回复）
    const result = await respond({
      visitorId: uid,
      sessionId: sid,
      message: String(message).trim(),
      pagePath,
    });

    // 助手消息入库
    const saved = await saveMessage({
      sessionId: sid,
      role: 'assistant',
      content: result.reply,
      isFallback: false,
      meta: {
        model: result.model,
        elapsedMs: result.elapsedMs,
        usage: result.usage,
        memoryCount: result.memoryCount,
        contextMessages: result.contextMessages,
      },
    });

    const intent = detectCommercialIntent(message);

    res.json({
      ok: true,
      sessionId: sid,
      messageId: saved.id,
      reply: result.reply,
      model: result.model,
      elapsedMs: result.elapsedMs,
      isFallback: false,          // 永远为 false：兜底路径不存在，失败即报错
      memoryCount: result.memoryCount,
      commercialIntent: intent.hasIntent,
      createdAt: saved.created_at,
    });
  } catch (e) {
    // AI 失败 → 502 + 错误码（前端显示不可用，不伪造内容）
    if (e.name === 'AiError') {
      console.error(`[chat] AI 调用失败 kind=${e.kind} status=${e.status} msg=${e.message}`);
      return res.status(502).json({
        error: '智能体暂时不可用，请稍后重试',
        error_code: 'AI_UPSTREAM_ERROR',
        aiErrorKind: e.kind,
      });
    }
    next(e);
  }
});

// ---------- 会话列表 ----------
r.get('/sessions', memberRequired(), async (req, res, next) => {
  try {
    const uid = scopedVisitorId(req);
    const { rows } = await pool.query(
      `SELECT id, title, message_count, last_active_at, created_at
         FROM chat_sessions WHERE visitor_id = $1
        ORDER BY last_active_at DESC LIMIT 20`,
      [uid]
    );
    res.json({ ok: true, sessions: rows });
  } catch (e) { next(e); }
});

// ---------- 会话历史 ----------
// ⚠️ 2027-01-01 修：原来只按 session_id 查，登录会员传任意 id 就能读到
//    别人的整段对话。现在先校验会话归属，且对不属于自己的会话返回 404
//    （不用 403，避免泄露「这个 id 确实存在」）。
r.get('/sessions/:id/messages', memberRequired(), async (req, res, next) => {
  try {
    const uid = scopedVisitorId(req);
    const { rows: owned } = await pool.query(
      `SELECT id FROM chat_sessions WHERE id = $1 AND visitor_id = $2`,
      [req.params.id, uid]
    );
    if (!owned.length) {
      return res.status(404).json({ error: '会话不存在', error_code: 'NOT_FOUND' });
    }
    const { rows } = await pool.query(
      `SELECT id, role, content, is_fallback, created_at
         FROM chat_messages WHERE session_id = $1 ORDER BY id ASC LIMIT 200`,
      [req.params.id]
    );
    res.json({ ok: true, messages: rows });
  } catch (e) { next(e); }
});

// ---------- 长期记忆 ----------
r.get('/memories', memberRequired(), async (req, res, next) => {
  try {
    const uid = scopedVisitorId(req);
    res.json({ ok: true, memories: await listMemories(uid) });
  } catch (e) { next(e); }
});

// 清除记忆（访客行使「被遗忘权」）
r.delete('/memories', memberRequired(), async (req, res, next) => {
  try {
    const uid = scopedVisitorId(req);
    const deleted = await clearMemories(uid);
    res.json({ ok: true, deleted });
  } catch (e) { next(e); }
});

// ---------- 留资 ----------
// ⚠️ 2027-01-01 加限流：这个端点不需要登录（游客也能留资），
//    原来完全不限流 → 可被脚本刷出成堆垃圾留资，把后台看板淹掉。
r.post('/lead', leadLimiter, async (req, res, next) => {
  try {
    const { visitorId, sessionId, name, email, phone, company, intent, budget, note, source } = req.body || {};
    if (!name && !email && !phone) {
      return res.status(400).json({ error: '请至少提供一种联系方式（姓名/邮箱/手机）' });
    }
    const lead = await createLead({
      visitorId: visitorId ? String(visitorId).slice(0, 64) : null,
      sessionId: sessionId || null,
      name: name || null,
      email: email || null,
      phone: phone || null,
      company: company || null,
      intent: intent || null,
      budget: budget || null,
      note: note || null,
      source: source || 'chat',
    });
    res.json({ ok: true, id: lead.id, createdAt: lead.created_at });
  } catch (e) { next(e); }
});

// ---------- 智能体自检（诊断用） ----------
r.get('/status', async (req, res) => {
  // 访问权限判定（不拦截，只报告）—— 前端据此决定显示正常入口还是付费墙
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  const access = await checkMemberAccess(token);

  res.json({
    ok: true,
    configured: isAiConfigured(),
    model: AI_MODEL,
    // ★ 智能体是会员专属功能
    memberOnly: true,
    requiredPlan: MIN_PLAN,
    access: access.ok ? 'granted' : access.code,
    currentPlan: access.current_plan || null,
    features: {
      shortTermMemory: true,
      longTermMemory: true,
      commercialIntent: true,
    },
  });
});

export default r;
