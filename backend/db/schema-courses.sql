-- ==========================================================
-- MaxKB FDE 教学站 · 课程商业化 Schema
-- 需求（2026-12-31）：
--   1) 未登录看不到课程信息（付费墙）
--   2) 登录后学生可选课
--   3) 管理员可上传课程到课程信息页
--
-- 设计：
--   courses        课程实体（可售卖的最小单元）
--   course_lessons 课程下的课时/章节（管理员可增删改）
--   enrollments    学生选课记录
--   course_access  谁能看到课程信息（登录门槛 / 会员等级）
-- ==========================================================

-- ---------- 1. 课程表 ----------
CREATE TABLE IF NOT EXISTS courses (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug            TEXT UNIQUE NOT NULL,                 -- URL 友好标识，如 maxkb-fde-basic
    title           TEXT NOT NULL,
    subtitle        TEXT,
    description     TEXT,
    icon            TEXT NOT NULL DEFAULT '📘',
    cover_url       TEXT,
    -- 分类：course 正式课程 / topic 专题 / practice 实验 / scenario 场景
    category        TEXT NOT NULL DEFAULT 'course',
    -- 难度：beginner / intermediate / advanced
    level           TEXT NOT NULL DEFAULT 'beginner',
    -- 学时与课时数
    lessons_count   INTEGER NOT NULL DEFAULT 0,
    duration        TEXT,
    -- 最低可见会员等级：free 登录即可见 / standard / flagship
    min_plan        TEXT NOT NULL DEFAULT 'standard',
    -- 是否已发布（下架后学生看不到）
    is_published    BOOLEAN NOT NULL DEFAULT TRUE,
    -- 是否公开可见（false = 仅登录且有权限的人可见，未登录完全看不到）
    is_public       BOOLEAN NOT NULL DEFAULT FALSE,
    price           INTEGER NOT NULL DEFAULT 0,            -- 单位：元，0 = 随会员免费
    sort_order      INTEGER NOT NULL DEFAULT 0,
    created_by      UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_courses_cat     ON courses(category, sort_order);
CREATE INDEX IF NOT EXISTS idx_courses_pub     ON courses(is_published, is_public);
CREATE INDEX IF NOT EXISTS idx_courses_plan    ON courses(min_plan);

DROP TRIGGER IF EXISTS courses_updated_at ON courses;
CREATE TRIGGER courses_updated_at BEFORE UPDATE ON courses
  FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

-- ---------- 2. 课时表（管理员可增删改）----------
CREATE TABLE IF NOT EXISTS course_lessons (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id   UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title       TEXT NOT NULL,
    description TEXT,
    -- 课时内容类型：video / doc / code / practice / quiz
    kind        TEXT NOT NULL DEFAULT 'doc',
    content_url TEXT,                                      -- 视频/文档地址
    duration    TEXT,                                      -- 如 "15 分钟"
    -- 所属资源（downloads 里的 slug），下载时走付费墙校验
    resource_slug TEXT,
    -- 该课时最低会员等级（可单独设更高门槛）
    min_plan    TEXT NOT NULL DEFAULT 'standard',
    sort_order  INTEGER NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_lessons_course ON course_lessons(course_id, sort_order);

-- ⚠️ 2027-01-01 新增：(course_id, title) 唯一约束
--   原因：原表无唯一约束，seed 脚本的 ON CONFLICT DO NOTHING 形同虚设，
--   重复执行会不断堆出同名重复课时（深度学习专题曾变成 18 条 = 9 真实 + 9 占位）。
--   加上此约束后，seed 可用 ON CONFLICT (course_id, title) DO NOTHING 真正幂等。
CREATE UNIQUE INDEX IF NOT EXISTS idx_lessons_course_title ON course_lessons(course_id, title);

DROP TRIGGER IF EXISTS course_lessons_updated_at ON course_lessons;
CREATE TRIGGER course_lessons_updated_at BEFORE UPDATE ON course_lessons
  FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

-- ---------- 3. 选课记录 ----------
CREATE TABLE IF NOT EXISTS enrollments (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id   UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    status      TEXT NOT NULL DEFAULT 'active',            -- active / completed / dropped
    progress    INTEGER NOT NULL DEFAULT 0,                -- 百分比 0-100
    last_lesson_id UUID REFERENCES course_lessons(id) ON DELETE SET NULL,
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, course_id)
);
CREATE INDEX IF NOT EXISTS idx_enroll_user   ON enrollments(user_id);
CREATE INDEX IF NOT EXISTS idx_enroll_course ON enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_enroll_time   ON enrollments(enrolled_at DESC);

DROP TRIGGER IF EXISTS enrollments_updated_at ON enrollments;
CREATE TRIGGER enrollments_updated_at BEFORE UPDATE ON enrollments
  FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

-- ---------- 4. 学习进度（按课时记录）----------
CREATE TABLE IF NOT EXISTS lesson_progress (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id   UUID NOT NULL REFERENCES course_lessons(id) ON DELETE CASCADE,
    completed   BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at TIMESTAMPTZ,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, lesson_id)
);
CREATE INDEX IF NOT EXISTS idx_lesson_prog_user ON lesson_progress(user_id);
