-- ==========================================================
-- 密码修改 · Schema 增量（2027-01-01）
--
-- 背景：JWT 是无状态的，修改密码后**旧 token 仍然有效**。
--       若不做处理，泄露的 token 可在改密后继续使用 —— 这是真实的安全缺口。
--
-- 方案：users 表增 token_version 列，改密时 +1。
--       鉴权中间件校验 token 里的 tv 与数据库一致，不一致即失效。
--       改密后所有设备需重新登录（这是改密的预期行为，也是安全基线）。
-- ==========================================================

-- ---------- 1. token 版本列 ----------
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;

-- ---------- 2. 密码变更审计 ----------
CREATE TABLE IF NOT EXISTS password_changes (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    changed_by   TEXT,                                     -- 操作者（本人 / admin:<email>）
    reason       TEXT,                                     -- self_change / admin_reset / forgot
    ip_address   INET,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pwd_changes_user ON password_changes(user_id, created_at DESC);

DROP TRIGGER IF EXISTS password_changes_updated_at ON password_changes;
