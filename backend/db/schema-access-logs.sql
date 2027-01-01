-- ==========================================================
-- 用户访问记录 · Schema（2027-01-01）
--
-- 需求：记录用户访问行为，用于
--   1) 运营分析 —— 哪些内容受欢迎、哪些是死角
--   2) 学习进度佐证 —— 观看时长印证「完成」不是随手点
--   3) 版权追溯 —— 内容被谁看过
--
-- 设计要点：
--   1) 记录粒度：页面/课时级事件（event），而非每次请求
--      → 避免高频写入把库打满
--   2) 事件类型用 CHECK 约束，保证数据可分析（不靠字符串猜）
--   3) 保留 user_id 但允许 NULL —— 游客访问也要记（分析流量来源）
--   4) 时长按「心跳累积」记录：前端定期上报观看秒数，
--      避免一次性上报造成数据失真
--   5) 分区友好的索引：按 (user_id, created_at) 与 (content_type, created_at)
-- ==========================================================

-- ---------- 1. 访问事件表 ----------
CREATE TABLE IF NOT EXISTS access_logs (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- 用户（游客为 NULL）
    user_id       UUID REFERENCES users(id) ON DELETE SET NULL,
    -- 事件类型
    --   page_view    页面浏览（课程列表/详情/学习页）
    --   content_view 课时内容打开
    --   content_complete 课时标记完成
    --   video_play   视频开始播放
    --   video_progress 视频观看心跳（带秒数）
    --   doc_read     正文阅读心跳
    --   link_click   外链点击
    --   download     附件下载
    --   enroll       选课
    --   purchase     下单
    --   login / logout
    event_type    TEXT NOT NULL CHECK (event_type IN (
                     'page_view', 'content_view', 'content_complete',
                     'video_play', 'video_progress', 'doc_read',
                     'link_click', 'download',
                     'enroll', 'purchase', 'login', 'logout'
                   )),
    -- 对象
    course_id     UUID REFERENCES courses(id) ON DELETE SET NULL,
    lesson_id     UUID REFERENCES course_lessons(id) ON DELETE SET NULL,
    content_type  TEXT,                          -- doc/video/link/code/...
    -- 附加信息（JSONB）：时长秒数、进度百分比、来源页面、referrer 等
    meta          JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- 时长（秒）—— 事件自带的观看/停留时长
    duration_sec  INTEGER NOT NULL DEFAULT 0,
    -- 是否已登录访客
    is_guest      BOOLEAN NOT NULL DEFAULT TRUE,
    ip_address    INET,
    user_agent    TEXT,
    -- 设备（桌面/移动）
    device        TEXT,
    -- 来源（哪个页面跳过来的）
    referrer      TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_access_user_time ON access_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_access_lesson     ON access_logs(lesson_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_access_course     ON access_logs(course_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_access_type_time   ON access_logs(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_access_time        ON access_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_access_guest      ON access_logs(created_at DESC) WHERE user_id IS NULL;

-- ---------- 2. 日汇总表（加速运营看板，避免实时扫明细） ----------
-- ⚠️ user_id 与 lesson_id 允许 NULL：
--    · 游客事件没有 user_id
--    · 页面级事件（page_view）没有 lesson_id
--    若设 NOT NULL，插入时会直接报错。
--    故主键改用代理列 id，NULL 维度用哨兵值 '' 参与唯一约束。
CREATE TABLE IF NOT EXISTS access_daily_stats (
    id            BIGSERIAL PRIMARY KEY,
    stat_date     DATE NOT NULL,
    user_id       UUID REFERENCES users(id) ON DELETE CASCADE,  -- NULL = 游客/汇总
    event_type    TEXT NOT NULL,
    content_type  TEXT NOT NULL DEFAULT 'all',
    lesson_id     UUID REFERENCES course_lessons(id) ON DELETE CASCADE,  -- NULL = 非课时级
    event_count   INTEGER NOT NULL DEFAULT 0,
    total_duration_sec INTEGER NOT NULL DEFAULT 0,
    unique_users  INTEGER NOT NULL DEFAULT 0,
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 唯一约束：NULL 在 Postgres 里互不相等，用 COALESCE 哨兵才能正确 upsert
CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_unique
  ON access_daily_stats
    (stat_date, COALESCE(user_id, '00000000-0000-0000-0000-000000000000'::uuid),
     event_type, content_type, COALESCE(lesson_id, '00000000-0000-0000-0000-000000000000'::uuid));

CREATE INDEX IF NOT EXISTS idx_daily_date ON access_daily_stats(stat_date DESC);
CREATE INDEX IF NOT EXISTS idx_daily_user ON access_daily_stats(user_id, stat_date DESC);

-- ---------- 3. 学习时长汇总（挂在用户-课时维度） ----------
CREATE TABLE IF NOT EXISTS user_lesson_access (
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id     UUID NOT NULL REFERENCES course_lessons(id) ON DELETE CASCADE,
    first_viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_viewed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    view_count    INTEGER NOT NULL DEFAULT 0,
    total_seconds INTEGER NOT NULL DEFAULT 0,
    last_position TEXT,                           -- 阅读/播放位置（断点续学）
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_ula_lesson ON user_lesson_access(lesson_id);
