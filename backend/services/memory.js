/**
 * 聊天记忆服务
 *
 * 双层记忆设计：
 *   短期（会话内）  chat_messages —— 保留最近 N 轮作为模型上下文
 *   长期（跨会话）  chat_memories —— 访客画像/偏好/事实，跨会话召回
 *
 * 与 OpenClaw 侧 memory 完全隔离：
 *   这里的 memory 属于「站点访客」，不与小陶老师的个人记忆混用。
 */

import { pool } from '../db/pool.js';

const SHORT_TERM_TURNS = 10;      // 短期记忆：最近 10 条消息
const LONG_TERM_TOP_K = 6;        // 长期记忆：召回 6 条
const MEMORY_MIN_LENGTH = 4;      // 长期记忆内容最短长度
const MEMORY_IMPORTANCE_MIN = 3;  // 低于此重要性不入库

// ---------- 会话 ----------

export async function ensureSession({ visitorId, sessionId, source = 'widget', pagePath = null }) {
  if (sessionId) {
    const { rows } = await pool.query(
      `SELECT id FROM chat_sessions WHERE id = $1 AND visitor_id = $2`,
      [sessionId, visitorId]
    );
    if (rows.length) {
      await pool.query(
        `UPDATE chat_sessions SET last_active_at = NOW() WHERE id = $1`,
        [rows[0].id]
      );
      return rows[0].id;
    }
  }
  const { rows } = await pool.query(
    `INSERT INTO chat_sessions (visitor_id, source, page_path)
     VALUES ($1, $2, $3) RETURNING id`,
    [visitorId, source, pagePath]
  );
  return rows[0].id;
}

export async function saveMessage({ sessionId, role, content, tokens = null, isFallback = false, meta = null }) {
  const { rows } = await pool.query(
    `INSERT INTO chat_messages (session_id, role, content, tokens, is_fallback, meta)
     VALUES ($1,$2,$3,$4,$5,$6)
     RETURNING id, created_at`,
    [sessionId, role, content, tokens, isFallback, meta ? JSON.stringify(meta) : null]
  );
  await pool.query(
    `UPDATE chat_sessions
        SET message_count = message_count + 1, last_active_at = NOW()
      WHERE id = $1`,
    [sessionId]
  );
  return rows[0];
}

/** 读取最近 N 条消息，作为模型上下文 */
export async function loadRecentMessages(sessionId, limit = SHORT_TERM_TURNS) {
  const { rows } = await pool.query(
    `SELECT role, content, is_fallback
       FROM chat_messages
      WHERE session_id = $1
      ORDER BY id DESC
      LIMIT $2`,
    [sessionId, limit]
  );
  return rows.reverse();
}

/** 首条用户消息自动生成会话标题 */
export async function ensureSessionTitle(sessionId, content) {
  const { rows } = await pool.query(
    `SELECT title FROM chat_sessions WHERE id = $1`,
    [sessionId]
  );
  if (rows.length && rows[0].title) return;
  const title = String(content || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!title) return;
  await pool.query(
    `UPDATE chat_sessions SET title = $1 WHERE id = $2 AND title IS NULL`,
    [title, sessionId]
  );
}

// ---------- 长期记忆 ----------

/** 召回该访客的长期记忆（按重要性 + 命中次数排序） */
export async function recallMemories(visitorId, limit = LONG_TERM_TOP_K) {
  const { rows } = await pool.query(
    `SELECT id, kind, content, importance
       FROM chat_memories
      WHERE visitor_id = $1
      ORDER BY importance DESC, hit_count DESC, updated_at DESC
      LIMIT $2`,
    [visitorId, limit]
  );
  if (rows.length) {
    await pool.query(
      `UPDATE chat_memories
          SET hit_count = hit_count + 1, last_hit_at = NOW()
        WHERE id = ANY($1::uuid[])`,
      [rows.map(r => r.id)]
    );
  }
  return rows;
}

/** 写入一条长期记忆（同访客同内容去重） */
export async function writeMemory({ visitorId, kind = 'fact', content, importance = 3, source = 'auto' }) {
  const text = String(content || '').trim();
  if (!text || text.length < MEMORY_MIN_LENGTH) return null;
  if (importance < MEMORY_IMPORTANCE_MIN) return null;

  const { rows } = await pool.query(
    `INSERT INTO chat_memories (visitor_id, kind, content, importance, source)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [visitorId, kind, text, importance, source]
  );
  // ON CONFLICT 需要唯一约束，这里退化为手工去重
  if (rows.length) return rows[0].id;

  const existing = await pool.query(
    `SELECT id FROM chat_memories
      WHERE visitor_id = $1 AND content = $2 LIMIT 1`,
    [visitorId, text]
  );
  if (existing.rows.length) {
    await pool.query(
      `UPDATE chat_memories SET importance = GREATEST(importance, $3), updated_at = NOW()
        WHERE id = $1`,
      [existing.rows[0].id, importance]
    );
    return existing.rows[0].id;
  }
  const ins = await pool.query(
    `INSERT INTO chat_memories (visitor_id, kind, content, importance, source)
     VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [visitorId, kind, text, importance, source]
  );
  return ins.rows[0].id;
}

/** 列出访客的长期记忆（管理/调试用） */
export async function listMemories(visitorId) {
  const { rows } = await pool.query(
    `SELECT id, kind, content, importance, source, hit_count, created_at
       FROM chat_memories WHERE visitor_id = $1
      ORDER BY importance DESC, updated_at DESC`,
    [visitorId]
  );
  return rows;
}

/** 删除访客全部记忆（隐私：用户要求遗忘时调用） */
export async function clearMemories(visitorId) {
  const { rowCount } = await pool.query(
    `DELETE FROM chat_memories WHERE visitor_id = $1`,
    [visitorId]
  );
  return rowCount;
}

// ---------- 留资 ----------

export async function createLead({ visitorId = null, sessionId = null, name = null, email = null,
                                  phone = null, company = null, intent = null, budget = null,
                                  note = null, source = 'chat' }) {
  const { rows } = await pool.query(
    `INSERT INTO chat_leads
       (visitor_id, session_id, name, email, phone, company, intent, budget, note, source)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING id, created_at`,
    [visitorId, sessionId, name, email, phone, company, intent, budget, note, source]
  );
  return rows[0];
}

export async function listLeads(limit = 50) {
  const { rows } = await pool.query(
    `SELECT * FROM chat_leads ORDER BY created_at DESC LIMIT $1`,
    [limit]
  );
  return rows;
}
