-- ==========================================================
-- MaxKB FDE 教学站 · 智能体聊天记忆层 Schema
-- 设计：短期会话记忆 + 长期记忆双层
--   chat_sessions   会话（一次对话一条）
--   chat_messages   消息（会话内逐条）
--   chat_memories   长期记忆（跨会话召回的访客画像/偏好）
--   chat_leads      商业化留资（智能体识别到商机时写入）
-- 由 小Q 为小陶老师生成 · 2026-12-31
-- ==========================================================

-- ---------- 1. 会话表 ----------
CREATE TABLE IF NOT EXISTS chat_sessions (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id    TEXT NOT NULL,                              -- 前端生成的访客标识（localStorage）
    title         TEXT,                                       -- 首条消息自动生成标题
    source        TEXT NOT NULL DEFAULT 'widget',             -- widget / page / api
    page_path     TEXT,                                       -- 访客所在页面
    message_count INTEGER NOT NULL DEFAULT 0,
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_visitor ON chat_sessions(visitor_id);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_time    ON chat_sessions(last_active_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_source  ON chat_sessions(source);

-- ---------- 2. 消息表 ----------
CREATE TABLE IF NOT EXISTS chat_messages (
    id          BIGSERIAL PRIMARY KEY,
    session_id  UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
    role        TEXT NOT NULL,                                -- user / assistant / system
    content     TEXT NOT NULL,
    tokens      INTEGER,
    is_fallback BOOLEAN NOT NULL DEFAULT FALSE,               -- TRUE = 走了兜底路径（非真实 AI 生成）
    meta        JSONB,                                        -- 模型名/耗时/finish_reason 等
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id, id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_time    ON chat_messages(created_at DESC);

-- ---------- 3. 长期记忆表（跨会话） ----------
CREATE TABLE IF NOT EXISTS chat_memories (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id   TEXT NOT NULL,
    kind         TEXT NOT NULL DEFAULT 'fact',                -- fact / preference / profile / goal
    content      TEXT NOT NULL,
    importance   SMALLINT NOT NULL DEFAULT 3,                 -- 1-5，越高越优先召回
    source       TEXT NOT NULL DEFAULT 'auto',                -- auto（模型提取）/ manual（人工）
    hit_count    INTEGER NOT NULL DEFAULT 0,
    last_hit_at  TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_chat_memories_visitor ON chat_memories(visitor_id);
CREATE INDEX IF NOT EXISTS idx_chat_memories_kind     ON chat_memories(visitor_id, kind);
CREATE INDEX IF NOT EXISTS idx_chat_memories_import   ON chat_memories(visitor_id, importance DESC);

DROP TRIGGER IF EXISTS chat_memories_updated_at ON chat_memories;
CREATE TRIGGER chat_memories_updated_at BEFORE UPDATE ON chat_memories
  FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

-- ---------- 4. 商业化留资表 ----------
CREATE TABLE IF NOT EXISTS chat_leads (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id  TEXT,
    session_id  UUID REFERENCES chat_sessions(id) ON DELETE SET NULL,
    name        TEXT,
    email       TEXT,
    phone       TEXT,
    company     TEXT,
    intent      TEXT,                                         -- 识别到的需求意图
    budget      TEXT,
    note        TEXT,
    source      TEXT NOT NULL DEFAULT 'chat',                  -- chat / commercial_page
    status      TEXT NOT NULL DEFAULT 'new',                   -- new / contacted / converted / archived
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_chat_leads_status ON chat_leads(status);
CREATE INDEX IF NOT EXISTS idx_chat_leads_time   ON chat_leads(created_at DESC);
