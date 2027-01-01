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

const chatLimiter = require_limiter();

function require_limiter() {
  // 聊天限流：每 IP 每分钟 30 条，防止刷 API 额度
  const buckets = new Map();
  const WINDOW = 60_000, MAX = 30;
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
      return res.status(429).json({ error: '对话过于频繁，请稍后再试', error_code: 'RATE_LIMITED' });
    }
    // 顺手清理过期桶，防止 Map 无限增长
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (now - v.start > WINDOW) buckets.delete(k);
    }
    next();
  };
}

// ---------- 核心：发送消息 ----------
// ⚠️ 会员门禁（2027-01-01）：智能体仅会员可用，后端强制
r.post('/message', memberRequired(), chatLimiter, async (req, res, next) => {
  try {
    const { visitorId, sessionId, message, pagePath = null } = req.body || {};

    if (!visitorId || !String(visitorId).trim()) {
      return res.status(400).json({ error: 'visitorId 必填', error_code: 'BAD_REQUEST' });
    }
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

    const uid = String(visitorId).trim().slice(0, 64);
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
    const { visitorId } = req.query;
    if (!visitorId) return res.status(400).json({ error: 'visitorId 必填' });
    const { rows } = await pool.query(
      `SELECT id, title, message_count, last_active_at, created_at
         FROM chat_sessions WHERE visitor_id = $1
        ORDER BY last_active_at DESC LIMIT 20`,
      [String(visitorId).slice(0, 64)]
    );
    res.json({ ok: true, sessions: rows });
  } catch (e) { next(e); }
});

// ---------- 会话历史 ----------
r.get('/sessions/:id/messages', memberRequired(), async (req, res, next) => {
  try {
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
    const { visitorId } = req.query;
    if (!visitorId) return res.status(400).json({ error: 'visitorId 必填' });
    res.json({ ok: true, memories: await listMemories(String(visitorId).slice(0, 64)) });
  } catch (e) { next(e); }
});

// 清除记忆（访客行使「被遗忘权」）
r.delete('/memories', memberRequired(), async (req, res, next) => {
  try {
    const { visitorId } = req.query;
    if (!visitorId) return res.status(400).json({ error: 'visitorId 必填' });
    const deleted = await clearMemories(String(visitorId).slice(0, 64));
    res.json({ ok: true, deleted });
  } catch (e) { next(e); }
});

// ---------- 留资 ----------
r.post('/lead', async (req, res, next) => {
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
