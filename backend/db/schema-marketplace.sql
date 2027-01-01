-- ==========================================================
-- 课程市场 · 商业化 Schema
-- 需求（2027-01-01）：参考 edu.tksai.com/market 的市场机制
--   1) 未登录看得到商品但看不到课时内容（发现层 ≠ 交易层）
--   2) 登录后可购买/选课，付费课走订单流程
--   3) 市场需要「销量 / 浏览量 / 排序」等转化信号
--
-- 设计要点：
--   course_stats     课程侧计数（浏览 / 销量 / 评分）—— 不随用户登录态暴露
--   course_orders    订单表（付费课购买凭证）—— 未登录不可读
--   复用既有 enrollments 作为「已拥有」凭证，
--   付费课购买成功后自动创建 active enrollment。
-- ==========================================================

-- ---------- 1. 课程市场计数 ----------
CREATE TABLE IF NOT EXISTS course_stats (
    course_id     UUID PRIMARY KEY REFERENCES courses(id) ON DELETE CASCADE,
    views         INTEGER NOT NULL DEFAULT 0,     -- 浏览量
    sales         INTEGER NOT NULL DEFAULT 0,     -- 销量（成交数）
    enrollments   INTEGER NOT NULL DEFAULT 0,     -- 选课数（含免费）
    rating        NUMERIC(2,1) NOT NULL DEFAULT 5.0,
    rating_count  INTEGER NOT NULL DEFAULT 0,
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 为已有课程补齐统计行（幂等）
INSERT INTO course_stats (course_id)
SELECT id FROM courses
ON CONFLICT (course_id) DO NOTHING;

-- ---------- 2. 订单表（付费课购买） ----------
CREATE TABLE IF NOT EXISTS course_orders (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_no      TEXT UNIQUE NOT NULL,           -- 订单号（对外展示）
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id     UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    amount        INTEGER NOT NULL,               -- 金额（分），与 courses.price（元）对应
    status        TEXT NOT NULL DEFAULT 'pending',-- pending / paid / cancelled / refunded
    pay_method    TEXT,
    paid_at       TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_orders_user   ON course_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_course ON course_orders(course_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_paid_unique
    ON course_orders(user_id, course_id) WHERE status = 'paid';

DROP TRIGGER IF EXISTS course_orders_updated_at ON course_orders;
CREATE TRIGGER course_orders_updated_at BEFORE UPDATE ON course_orders
  FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

-- ---------- 3. 课程市场标签（替代教材/学科多维筛选） ----------
CREATE TABLE IF NOT EXISTS course_tags (
    id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    tag       TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    UNIQUE (course_id, tag)
);
CREATE INDEX IF NOT EXISTS idx_course_tags_tag ON course_tags(tag);

-- ---------- 4. 课程评价（可选，支撑"已售 N"之外的社会证明） ----------
CREATE TABLE IF NOT EXISTS course_reviews (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id   UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    content     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (course_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_reviews_course ON course_reviews(course_id, created_at DESC);
