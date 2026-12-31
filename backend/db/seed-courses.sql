-- ==========================================================
-- 课程种子数据 · 2026-12-31
-- 把站内既有内容（9 章体系 + 2 个专题 + 5 大场景）迁移为可售卖的课程实体。
-- 幂等：ON CONFLICT DO UPDATE / DO NOTHING，重复执行不产生重复数据。
--
-- 付费墙设计：
--   is_public = FALSE  → 未登录用户只能看到卡片摘要，看不到课时与详情
--   min_plan           → 最低可见会员等级
-- ==========================================================

-- ---------- 1. 主课程：MaxKB FDE 教学实战课 ----------
INSERT INTO courses
  (slug, title, subtitle, description, icon, category, level, lessons_count,
   duration, min_plan, is_published, is_public, price, sort_order)
VALUES
  ('maxkb-fde-basic',
   'MaxKB FDE 教学实战课',
   '基于 1Panel-dev/MaxKB 的开源企业级智能体平台教学 · 9 章体系',
   '这是本站的主课程。用 9 个章节讲清 RAG / LangChain / Workflow / MCP 四大技术底座，配合 6 步端到端实操与 5 大企业场景，把「企业 AI 落地」从概念变成可交付的工程动作。理论 30% + 实操 50% + 场景 20% 的三段式结构，每章都有明确产出物。',
   '🎓', 'course', 'beginner', 9, '18 学时', 'standard', TRUE, FALSE, 0, 10)
ON CONFLICT (slug) DO UPDATE SET
  title=EXCLUDED.title, subtitle=EXCLUDED.subtitle, description=EXCLUDED.description,
  icon=EXCLUDED.icon, category=EXCLUDED.category, level=EXCLUDED.level,
  lessons_count=EXCLUDED.lessons_count, duration=EXCLUDED.duration,
  min_plan=EXCLUDED.min_plan, is_published=EXCLUDED.is_published,
  is_public=EXCLUDED.is_public, price=EXCLUDED.price, sort_order=EXCLUDED.sort_order,
  updated_at=NOW();

-- ---------- 2. 专题：深度学习 ----------
INSERT INTO courses
  (slug, title, subtitle, description, icon, category, level, lessons_count,
   duration, min_plan, is_published, is_public, price, sort_order)
VALUES
  ('deep-learning-special',
   '深度学习专题',
   '9 章讲解 + 7 大实验 · 从原理到工程落地',
   '面向已有 Python 基础、希望补齐深度学习原理与实验能力的学习者。9 章讲解配合 7 大实验，涵盖模型结构、训练调优与工业视觉应用。',
   '🧠', 'topic', 'intermediate', 9, '16 学时', 'standard', TRUE, FALSE, 0, 20)
ON CONFLICT (slug) DO UPDATE SET
  title=EXCLUDED.title, subtitle=EXCLUDED.subtitle, description=EXCLUDED.description,
  icon=EXCLUDED.icon, lessons_count=EXCLUDED.lessons_count, duration=EXCLUDED.duration,
  min_plan=EXCLUDED.min_plan, is_published=EXCLUDED.is_published,
  is_public=EXCLUDED.is_public, updated_at=NOW();

-- ---------- 3. 专题：目标检测 ----------
INSERT INTO courses
  (slug, title, subtitle, description, icon, category, level, lessons_count,
   duration, min_plan, is_published, is_public, price, sort_order)
VALUES
  ('object-detection-special',
   '目标检测专题',
   '近三年 arXiv 文献精读 + 9 张自绘原理架构图',
   '从检测器通用架构到 YOLO 系列演进，配合近三年 arXiv 论文精读与自绘架构图，把「为什么这样设计」讲透。适合要写检测类论文或做工业视觉落地的人。',
   '🎯', 'topic', 'advanced', 9, '20 学时', 'flagship', TRUE, FALSE, 0, 30)
ON CONFLICT (slug) DO UPDATE SET
  title=EXCLUDED.title, subtitle=EXCLUDED.subtitle, description=EXCLUDED.description,
  icon=EXCLUDED.icon, lessons_count=EXCLUDED.lessons_count, duration=EXCLUDED.duration,
  min_plan=EXCLUDED.min_plan, is_published=EXCLUDED.is_published,
  is_public=EXCLUDED.is_public, updated_at=NOW();

-- ---------- 4. 场景包：5 大企业场景 ----------
INSERT INTO courses
  (slug, title, subtitle, description, icon, category, level, lessons_count,
   duration, min_plan, is_published, is_public, price, sort_order)
VALUES
  ('enterprise-scenarios',
   '5 大企业场景实战包',
   '高校客服 · 教师备课 · 文献精读 · 企业知识库 · 医院导诊',
   '把前面学的技术落到 5 个真实企业场景上，每个场景都给出需求拆解、知识库构建方案、Workflow 编排、验收指标与 ROI 测算。',
   '🏢', 'scenario', 'intermediate', 5, '10 学时', 'standard', TRUE, FALSE, 0, 40)
ON CONFLICT (slug) DO UPDATE SET
  title=EXCLUDED.title, subtitle=EXCLUDED.subtitle, description=EXCLUDED.description,
  icon=EXCLUDED.icon, lessons_count=EXCLUDED.lessons_count, duration=EXCLUDED.duration,
  min_plan=EXCLUDED.min_plan, is_published=EXCLUDED.is_published,
  is_public=EXCLUDED.is_public, updated_at=NOW();

-- ---------- 5. 主课程课时（对应 chapters 表的 8 章 + 1 个总览）----------
-- 从已有 chapters 表取 id/title/description 作为课时内容
INSERT INTO course_lessons
  (course_id, title, description, kind, duration, min_plan, sort_order, resource_slug)
SELECT c.id, ch.title, ch.description,
       CASE WHEN ch.tag = 'practice' THEN 'practice'
            WHEN ch.tag = 'scene'   THEN 'practice'
            ELSE 'doc' END,
       ch.duration, 'standard', ch.sort_order,
       CASE WHEN ch.id IN (7, 8) THEN 'r_e5f6g7h8.pptx' ELSE NULL END
  FROM courses c
  CROSS JOIN chapters ch
 WHERE c.slug = 'maxkb-fde-basic'
ON CONFLICT DO NOTHING;

-- 若 course_lessons 加了唯一约束则用下面这句（当前无约束，保留上面的写法）
-- 上面 ON CONFLICT DO NOTHING 在无唯一约束时不会去重，由下方清理脚本处理

-- ---------- 6. 专题课时 ----------
INSERT INTO course_lessons
  (course_id, title, description, kind, duration, min_plan, sort_order)
SELECT c.id, '第 ' || g.n || ' 章 · 深度学习原理与实验', NULL, 'doc', '1.5h', 'standard', g.n * 10
  FROM courses c
  CROSS JOIN generate_series(1, 9) AS g(n)
 WHERE c.slug = 'deep-learning-special'
ON CONFLICT DO NOTHING;

INSERT INTO course_lessons
  (course_id, title, description, kind, duration, min_plan, sort_order)
SELECT c.id, '第 ' || g.n || ' 章 · 检测器架构与论文精读', NULL, 'doc', '2h', 'flagship', g.n * 10
  FROM courses c
  CROSS JOIN generate_series(1, 9) AS g(n)
 WHERE c.slug = 'object-detection-special'
ON CONFLICT DO NOTHING;

INSERT INTO course_lessons
  (course_id, title, description, kind, duration, min_plan, sort_order)
SELECT c.id, s.name, NULL, 'practice', '2h', 'standard', g.n * 10
  FROM courses c
  CROSS JOIN (VALUES
    (1, '高校客服知识库'), (2, '教师备课助手'), (3, '文献精读工作流'),
    (4, '企业知识库平台'), (5, '医院导诊机器人')
  ) AS s(n, name)
  CROSS JOIN generate_series(1,1) AS g(n)
 WHERE c.slug = 'enterprise-scenarios'
ON CONFLICT DO NOTHING;

-- ---------- 7. 清理重复课时（幂等保障）----------
DELETE FROM course_lessons a
 USING course_lessons b
 WHERE a.id > b.id
   AND a.course_id = b.course_id
   AND a.title = b.title;

-- ---------- 8. 同步 lessons_count ----------
UPDATE courses c
   SET lessons_count = (
     SELECT COUNT(*)::int FROM course_lessons l
      WHERE l.course_id = c.id AND l.is_published = TRUE
   ), updated_at = NOW()
 WHERE c.slug IN ('maxkb-fde-basic','deep-learning-special','object-detection-special','enterprise-scenarios');
