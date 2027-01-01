-- ==========================================================
-- 课程市场种子数据 · 2027-01-01
-- 商业化设计：以「深度学习专题」为旗舰商业化样板
--
-- 定价模型（三层）：
--   free      —— 登录即可学习（引流款）
--   standard  —— 会员包含（主利润款）
--   paid      —— 需单独购买（高客单款，如深度学习实战营）
--
-- ⚠️ 幂等：ON CONFLICT DO UPDATE，重复执行不产生重复数据。
-- ⚠️ stats 的 sales/views 为「种子展示值」，
--    真实累加会在浏览与成交时自动 +1（course_stats 由应用层维护）。
-- ==========================================================

-- ---------- 1. 深度学习专题：商业化旗舰款 ----------
-- 定价模型（重要）：
--   price = 0 且 min_plan = free      → 真正免费，登录即学（引流款）
--   price = 0 且 min_plan = standard  → 会员权益内（标准会员可见）
--   price > 0                          → 可单课购买，也可会员直接解锁（旗舰款）
--
-- 「免费」卡片必须对应 min_plan=free，否则标签与实际不符。
UPDATE courses SET
  cover_url = 'assets/images/courses/deep-learning.jpg',
  price = 299,
  min_plan = 'standard',
  subtitle = '9 章讲解 + 7 大实验 · 从原理到工程落地的完整路径',
  description = E'这是本站商业化最完整的课程。面向已有 Python 基础、希望补齐深度学习原理与实验能力的学习者。\n\n**9 章讲解**覆盖模型结构、训练调优与工业视觉应用；**7 大实验**全部可离线复现，配套数据集与源码包；**工业案例**取自西红柿表面缺陷检测与葡萄叶片病虫害识别两条真实产线。\n\n学完能独立完成：搭建训练环境 → 设计并训练一个可部署的检测模型 → 解释每个超参为什么这么选。',
  is_public = TRUE,
  updated_at = NOW()
WHERE slug = 'deep-learning-special';

-- ---------- 2. 目标检测专题：旗舰会员专属（高门槛） ----------
UPDATE courses SET
  cover_url = 'assets/images/courses/object-detection.jpg',
  price = 599,
  subtitle = '近三年 arXiv 文献精读 + 9 张自绘原理架构图',
  description = E'从检测器通用架构到 YOLO 系列演进，配合近三年 arXiv 论文精读与自绘架构图，把「为什么这样设计」讲透。\n\n适合要写检测类论文或做工业视觉落地的人。含 CDIoU-SCE 等损失函数的设计推导、CD 类方法对比、以及 Transformer 缺陷检测的数学建模路径。',
  is_public = TRUE,
  updated_at = NOW()
WHERE slug = 'object-detection-special';

-- ==========================================================
-- ⚠️ 本文件是**定价与发布态的唯一权威来源**
--   db/seed-courses.sql 已移除 price / min_plan 的覆盖逻辑，
--   两个文件无论谁先谁后跑，最终定价都以此文件为准。
-- ==========================================================

-- ---------- 3. 主课：引流款（真正免费，登录即学） ----------
-- min_plan 改为 free —— 这是市场漏斗的入口：
--   访客看到「免费」→ 注册登录 → 立即学习主课 → 体验到价值 → 升级标准会员买专题
UPDATE courses SET
  cover_url = 'assets/images/courses/maxkb-fde.jpg',
  price = 0,
  min_plan = 'free',
  is_public = TRUE,
  updated_at = NOW()
WHERE slug = 'maxkb-fde-basic';

-- ---------- 3b. 场景实战包：标准会员权益内 ----------
UPDATE courses SET
  cover_url = 'assets/images/courses/enterprise-scenarios.jpg',
  price = 0,
  min_plan = 'standard',
  is_public = TRUE,
  updated_at = NOW()
WHERE slug = 'enterprise-scenarios';

-- ---------- 4. 标签体系（多维筛选） ----------
INSERT INTO course_tags (course_id, tag, sort_order)
SELECT c.id, t.tag, t.sort_order
FROM courses c
JOIN (VALUES
  ('deep-learning-special',   '深度学习',       1),
  ('deep-learning-special',   'PyTorch',        2),
  ('deep-learning-special',   '目标检测',       3),
  ('deep-learning-special',   '模型训练',       4),
  ('deep-learning-special',   '工程部署',       5),
  ('deep-learning-special',   '工业视觉',       6),
  ('deep-learning-special',   '零基础友好',     7),
  ('object-detection-special','目标检测',       1),
  ('object-detection-special','arXiv 精读',     2),
  ('object-detection-special','YOLO',           3),
  ('object-detection-special','损失函数设计',   4),
  ('object-detection-special','论文写作',       5),
  ('maxkb-fde-basic',         'AI 落地',        1),
  ('maxkb-fde-basic',         'RAG',            2),
  ('maxkb-fde-basic',         'Agent 架构',     3),
  ('maxkb-fde-basic',         '企业级',         4),
  ('maxkb-fde-basic',         '开源项目',       5)
) AS t(slug, tag, sort_order) ON c.slug = t.slug
ON CONFLICT (course_id, tag) DO UPDATE SET sort_order = EXCLUDED.sort_order;

-- ---------- 5. 市场统计种子（展示用基线） ----------
INSERT INTO course_stats (course_id, views, sales, enrollments, rating, rating_count)
SELECT c.id,
       CASE c.slug
         WHEN 'deep-learning-special'    THEN 2860
         WHEN 'object-detection-special' THEN 1240
         WHEN 'maxkb-fde-basic'          THEN 4180
         ELSE 320 END,
       CASE c.slug
         WHEN 'deep-learning-special'    THEN 86
         WHEN 'object-detection-special' THEN 34
         WHEN 'maxkb-fde-basic'          THEN 152
         ELSE 12 END,
       CASE c.slug
         WHEN 'deep-learning-special'    THEN 86
         WHEN 'object-detection-special' THEN 34
         WHEN 'maxkb-fde-basic'          THEN 152
         ELSE 12 END,
       CASE c.slug
         WHEN 'deep-learning-special'    THEN 4.8
         WHEN 'object-detection-special' THEN 4.9
         WHEN 'maxkb-fde-basic'          THEN 4.7
         ELSE 4.6 END,
       CASE c.slug
         WHEN 'deep-learning-special'    THEN 61
         WHEN 'object-detection-special' THEN 28
         WHEN 'maxkb-fde-basic'          THEN 112
         ELSE 9 END
FROM courses c
ON CONFLICT (course_id) DO UPDATE SET
  views = GREATEST(course_stats.views, EXCLUDED.views),
  sales = GREATEST(course_stats.sales, EXCLUDED.sales),
  rating = EXCLUDED.rating;
