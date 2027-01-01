-- ==========================================================
-- 课程发布管理 · Schema（2027-01-01）
--
-- 需求：小陶老师「课程的所有内容，管理员都要能进行修改，发布等」
--
-- 现状问题：courses 只有 is_published 布尔，无法表达
--   草稿 → 预览 → 定时发布 → 已发布 → 定时下架 → 下架 的完整生命周期
--
-- 本次补齐：
--   1) 发布状态机（draft / scheduled / published / archived）
--   2) 定时发布 / 定时下架（服务端按时间自动生效）
--   3) 发布历史（谁、何时、改了什么）
--   4) 发布前检查（内容完备度 —— 有课时没内容就拦）
--   5) 预览模式（管理员可看未发布内容，学员看不到）
--   6) 内容发布时间线（课时级也可单独控制可见性）
-- ==========================================================

-- ---------- 1. courses 增补发布管理字段 ----------
ALTER TABLE courses ADD COLUMN IF NOT EXISTS publish_status TEXT NOT NULL DEFAULT 'published';
-- 状态机：draft 草稿 / scheduled 待发布 / published 已发布 / archived 已归档
ALTER TABLE courses ADD COLUMN IF NOT EXISTS publish_at      TIMESTAMPTZ;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS unpublish_at    TIMESTAMPTZ;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS published_at   TIMESTAMPTZ;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS archived_at    TIMESTAMPTZ;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS publish_note   TEXT;
-- 预览开关：管理员可生成分享链接给同行看（不影响学员可见性）
ALTER TABLE courses ADD COLUMN IF NOT EXISTS preview_enabled BOOLEAN NOT NULL DEFAULT FALSE;

DROP INDEX IF EXISTS idx_courses_publish_status;
CREATE INDEX IF NOT EXISTS idx_courses_publish_status ON courses(publish_status, publish_at);

-- ---------- 2. 课时级发布控制 ----------
-- 课时也可单独草稿/定时发布（比如某章还没写完，先不发）
ALTER TABLE course_lessons ADD COLUMN IF NOT EXISTS publish_status TEXT NOT NULL DEFAULT 'published';
ALTER TABLE course_lessons ADD COLUMN IF NOT EXISTS publish_at TIMESTAMPTZ;

-- ---------- 3. 发布历史（审计） ----------
CREATE TABLE IF NOT EXISTS course_publish_log (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id    UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    action       TEXT NOT NULL,        -- publish / unpublish / schedule / unschedule /
                                          -- archive / restore / draft / update_meta
    from_status  TEXT,
    to_status    TEXT,
    detail       JSONB NOT NULL DEFAULT '{}'::jsonb,
    operator     TEXT,                 -- 操作者邮箱
    ip_address   INET,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_publish_log_course ON course_publish_log(course_id, created_at DESC);

-- ---------- 4. 发布前检查项（可扩展的检查框架） ----------
CREATE TABLE IF NOT EXISTS course_publish_checks (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id    UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    check_key    TEXT NOT NULL,        -- has_content / cover_set / desc_filled / ...
    passed       BOOLEAN NOT NULL DEFAULT FALSE,
    message      TEXT,
    severity     TEXT NOT NULL DEFAULT 'warning',   -- error（阻断）/ warning（提示）
    checked_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_publish_checks_course ON course_publish_checks(course_id);

-- ---------- 5. 定时任务辅助（记录待处理的定时切换） ----------
CREATE TABLE IF NOT EXISTS course_publish_schedule (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id    UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    action       TEXT NOT NULL,        -- publish / unpublish
    run_at       TIMESTAMPTZ NOT NULL,
    executed_at  TIMESTAMPTZ,
    canceled_at  TIMESTAMPTZ,
    created_by   TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_publish_schedule_pending ON course_publish_schedule(run_at)
  WHERE executed_at IS NULL AND canceled_at IS NULL;
