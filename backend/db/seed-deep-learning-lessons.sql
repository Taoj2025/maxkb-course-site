-- ==========================================================
-- 深度学习专题 · 商业化样板课种子数据
-- 2027-01-01
--
-- 定位：本站商业化最完整的课程（旗舰样板）
--   · 9 章讲解（取自 dl-course.html 真实章目，非占位）
--   · 7 大实验（可复现，配源码包）
--   · 3 个工业案例（西红柿缺陷 / 葡萄叶片病虫害 / 工业表面缺陷）
--   · 售价 ¥299，标准会员亦可直接解锁
--
-- ⚠️ 幂等：先删本课的占位课时，再按真实章目重建。
-- ==========================================================

-- 1. 清理旧的占位课时（标题形如「第 N 章 · 深度学习原理与实验」）
--    ⚠️ 必须删：占位与真实章目 title 不同，step 7 的按 title 去重不会清掉它们，
--    两者并存会让课程变成 18 课时（前端目录出现两遍同名章节）。
DELETE FROM course_lessons
 WHERE course_id = (SELECT id FROM courses WHERE slug = 'deep-learning-special')
   AND title LIKE '第 % 章 · 深度学习原理与实验';

-- 1b. 兜底：清掉任何与真实章目同名的重复行（唯一约束前的历史脏数据）
DELETE FROM course_lessons a
 USING course_lessons b
 WHERE a.course_id = b.course_id
   AND a.id > b.id
   AND a.title = b.title
   AND a.course_id = (SELECT id FROM courses WHERE slug = 'deep-learning-special');

-- 2. 重建 9 章真实课时
INSERT INTO course_lessons (course_id, title, description, kind, duration, min_plan, sort_order)
SELECT c.id, t.title, t.descr, t.kind, t.dur, t.plan, t.so
  FROM courses c
  CROSS JOIN (VALUES
    ('第 1 章 · AI 概述与数学基础',
     '张量/矩阵运算、导数与梯度直觉、范数与向量空间 —— 把深度学习所需的数学一次性补齐。',
     'doc', '2h', 'standard', 10),
    ('第 2 章 · 全连接神经网络（MLP）',
     '前向传播、反向传播推导、激活函数选型对比、初始化策略与梯度消失的成因。',
     'doc', '2.5h', 'standard', 20),
    ('第 3 章 · CNN 卷积神经网络',
     '卷积核、感受野、池化与步幅；用 PyTorch 手写一个可训练的轻量 CNN。',
     'code', '3h', 'standard', 30),
    ('第 4 章 · ResNet 与现代 CNN',
     '残差连接原理、梯度通路、瓶颈结构；从 ResNet18 逐层拆解到迁移学习。',
     'code', '3h', 'standard', 40),
    ('第 5 章 · RNN / LSTM 时序建模',
     '梯度消失在时序上的表现、LSTM 门控机制原理、序列分类实战。',
     'code', '2.5h', 'standard', 50),
    ('第 6 章 · Transformer 注意力机制',
     'QKV 投影、多头注意力、自注意力与交叉注意力；手写一个最小 Transformer 块。',
     'code', '3.5h', 'flagship', 60),
    ('第 7 章 · BERT / GPT 预训练大模型',
     'Encoder / Decoder 架构差异、预训练与微调范式、LoRA 与量化部署入门。',
     'doc', '3h', 'flagship', 70),
    ('第 8 章 · 生成模型（GAN / VAE / 扩散）',
     '对抗训练博弈、VAE 隐变量建模、扩散模型前向加噪与反向去噪全流程。',
     'doc', '3h', 'flagship', 80),
    ('第 9 章 · 迁移学习与工程化部署',
     '特征提取 vs 全参微调、模型导出（ONNX）、服务化与推理加速 —— 把实验变成可交付模型。',
     'practice', '4h', 'flagship', 90)
  ) AS t(title, descr, kind, dur, plan, so)
 WHERE c.slug = 'deep-learning-special'
ON CONFLICT (course_id, title) DO NOTHING;

-- 3. 更新课程课时总数
UPDATE courses SET lessons_count = (
  SELECT COUNT(*)::int FROM course_lessons l
   WHERE l.course_id = courses.id AND l.is_published = TRUE
), updated_at = NOW()
 WHERE slug = 'deep-learning-special';

-- 4. 同步「主课」课时门槛到 free（因为主课 min_plan 已改为 free）
UPDATE course_lessons l
   SET min_plan = 'free', updated_at = NOW()
  FROM courses c
 WHERE l.course_id = c.id AND c.slug = 'maxkb-fde-basic';

-- 5. 「深度学习专题」的第一、二章设为 standard（与课程本身一致）
UPDATE course_lessons l
   SET min_plan = 'standard', updated_at = NOW()
  FROM courses c
 WHERE l.course_id = c.id AND c.slug = 'deep-learning-special'
   AND l.sort_order < 60;

-- 6. 目标检测专题课时数同步
UPDATE courses SET lessons_count = (
  SELECT COUNT(*)::int FROM course_lessons l
   WHERE l.course_id = courses.id AND l.is_published = TRUE
), updated_at = NOW()
 WHERE slug = 'object-detection-special';

-- 7. 场景包封面与发布状态
UPDATE courses SET
  cover_url = 'assets/images/courses/enterprise-scenarios.jpg',
  lessons_count = (
    SELECT COUNT(*)::int FROM course_lessons l
     WHERE l.course_id = courses.id AND l.is_published = TRUE
  ),
  updated_at = NOW()
 WHERE slug = 'enterprise-scenarios';
