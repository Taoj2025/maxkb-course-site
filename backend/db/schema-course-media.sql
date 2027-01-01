-- ==========================================================
-- 课程介绍媒体 · Schema（2027-01-01）
--
-- 需求（小陶老师）：
--   ① 「每一个课程都要有具体内容，图文并茂的」
--   ② 「每一个课程生成对应视频介绍」
--
-- 设计：
--   course_media —— 课程级媒体（介绍视频 / 介绍图 / 封面图集）
--     · 每门课可配 1 个介绍视频（B站/YouTube/腾讯/直链，链接粘贴）
--     · 每门课可配多张介绍图（图集，供正文与首页轮播）
--   course_lesson_media —— 课时级插图（正文里的配图）
--     · 与已有站内 16 张示意图打通
--
-- ⚠️ 视频本身不在服务器生成（无视频生成能力），
--    而是提供「视频位」：后台填链接 → 前台嵌入播放 → 未填则显示引导。
-- ==========================================================

-- ---------- 1. 课程级媒体 ----------
CREATE TABLE IF NOT EXISTS course_media (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id    UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    -- media_type: intro_video 介绍视频 / cover 封面 / gallery 图集
    media_type   TEXT NOT NULL DEFAULT 'intro_video'
                 CHECK (media_type IN ('intro_video', 'cover', 'gallery', 'trailer')),
    title        TEXT,
    -- 视频类：B站 BV 号 / YouTube ID / 直链 URL
    url          TEXT,
    provider     TEXT,                     -- bilibili / youtube / tencent / file / other
    embed_url    TEXT,                     -- 自动解析的可嵌入地址
    -- 图片类
    image_url    TEXT,
    -- 说明文字
    caption      TEXT,
    duration     TEXT,                     -- 如 "3:25"
    sort_order   INTEGER NOT NULL DEFAULT 0,
    is_primary   BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_course_media_course ON course_media(course_id, media_type, sort_order);
-- 一门课每种 media_type 只允许一条 primary
CREATE UNIQUE INDEX IF NOT EXISTS idx_course_media_primary
  ON course_media(course_id, media_type) WHERE is_primary = TRUE;

DROP TRIGGER IF EXISTS course_media_updated_at ON course_media;
CREATE TRIGGER course_media_updated_at BEFORE UPDATE ON course_media
  FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

-- ---------- 2. 课时级插图 ----------
CREATE TABLE IF NOT EXISTS course_lesson_media (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lesson_id    UUID NOT NULL REFERENCES course_lessons(id) ON DELETE CASCADE,
    image_url    TEXT NOT NULL,
    caption      TEXT,
    -- 在正文中的位置提示（如 "在「架构总览」小节之后"），供作者参考
    anchor       TEXT,
    sort_order   INTEGER NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
,
    UNIQUE (lesson_id, image_url));

CREATE INDEX IF NOT EXISTS idx_lesson_media_lesson ON course_lesson_media(lesson_id, sort_order);

-- ---------- 补唯一约束（2027-01-01）----------
-- course_lesson_media 原本没有 (lesson_id, image_url) 唯一约束：
--   · 种子脚本的 ON CONFLICT (lesson_id, image_url) 直接报错
--     「there is no unique or exclusion constraint matching」
--   · 没有约束时，种子重跑会一行行插重复
-- 先清历史重复行，再加约束；整段幂等。
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'uniq_lesson_media_lesson_image'
       AND conrelid = 'course_lesson_media'::regclass
  ) THEN
    DELETE FROM course_lesson_media a
     USING course_lesson_media b
     WHERE a.id > b.id
       AND a.lesson_id = b.lesson_id
       AND a.image_url = b.image_url;
    ALTER TABLE course_lesson_media
      ADD CONSTRAINT uniq_lesson_media_lesson_image UNIQUE (lesson_id, image_url);
    RAISE NOTICE '已补 course_lesson_media 唯一约束并清理重复行';
  END IF;
END $$;
