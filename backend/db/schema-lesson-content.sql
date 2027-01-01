-- ==========================================================
-- 课程内容 · Schema（2027-01-01）
--
-- 需求：课程骨架已有，但「具体内容」需可在后台自助编辑，
--      且支持多种内容形态：
--        视频 → 粘贴链接（B站/YouTube/腾讯视频等）
--        文档 → 正文（富文本/Markdown）或外链接口
--        代码 → 代码块
--        练习 → 题目 + 附件
--
-- 设计要点：
--   1) 正文与课时分离（course_lesson_contents 一对一）
--      → 课时表只做目录（轻量、可排序），内容表存正文（可大）
--   2) content_type 决定渲染方式；content_json 存该类型的专属数据
--      → 加新形态只需加一个 type，不必改表结构
--   3) external_resources 存多个附件/外链（JSONB 数组）
--   4) content_body 存正文（Markdown）
-- ==========================================================

-- ---------- 1. 课时内容表 ----------
CREATE TABLE IF NOT EXISTS course_lesson_contents (
    lesson_id       UUID PRIMARY KEY REFERENCES course_lessons(id) ON DELETE CASCADE,
    -- 内容形态：doc 正文 / video 视频 / link 外链 / code 代码 / practice 练习 / quiz 测验
    content_type    TEXT NOT NULL DEFAULT 'doc',
    -- 正文（Markdown）。video/link 类型时为空
    content_body    TEXT,
    -- 专属数据（JSONB）：
    --   video  → { provider:'bilibili', url, embedUrl, pageUrl, duration, cover }
    --   link   → { url, label, openInNewTab, source:'external' }
    --   code   → { language, filename, repoUrl }
    --   practice→ { instructions, deliverables[] }
    --   quiz   → { questions[] }
    content_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- 附件列表（JSONB 数组）：{ name, url, size, type }
    attachments     JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- 学习时长（分钟），用于进度估算
    estimated_minutes INTEGER NOT NULL DEFAULT 0,
    -- 是否允许下载原文件
    allow_download  BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lesson_contents_type ON course_lesson_contents(content_type);

DROP TRIGGER IF EXISTS course_lesson_contents_updated_at ON course_lesson_contents;
CREATE TRIGGER course_lesson_contents_updated_at BEFORE UPDATE ON course_lesson_contents
  FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

-- ---------- 2. 课程章节（可选：课时再分组） ----------
-- 说明：先不做分组，保持两层结构（课程 → 课时 → 内容）。
--      若后续需要「模块/单元」，可在此扩展。

-- ---------- 3. 内容变更历史（可追溯，支持"改坏了回滚"） ----------
CREATE TABLE IF NOT EXISTS course_content_revisions (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lesson_id     UUID NOT NULL REFERENCES course_lessons(id) ON DELETE CASCADE,
    content_type  TEXT,
    content_body  TEXT,
    content_json  JSONB,
    attachments   JSONB,
    edited_by     TEXT,
    note          TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_content_rev_lesson ON course_content_revisions(lesson_id, created_at DESC);
