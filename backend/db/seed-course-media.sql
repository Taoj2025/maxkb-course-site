-- ==========================================================
-- 课程媒体种子 · 2027-01-01
--
-- 1) 注册课程介绍图（4 张，PIL 生成）
-- 2) 注册课程介绍视频位（预留 —— 后台粘贴链接即可生效）
-- 3) 把站内已有的 16 张示意图挂到对应课时（图文并茂）
-- 4) 课时正文插入配图引用
-- ==========================================================

-- ---------- 1. 课程介绍图 ----------
INSERT INTO course_media (course_id, media_type, title, image_url, caption, sort_order, is_primary)
SELECT c.id, 'cover', c.title || ' · 课程介绍', 'assets/images/course-intro/' || v.fname || '.jpg',
       v.caption, 10, TRUE
  FROM courses c
  JOIN (VALUES
    ('maxkb-fde-basic',      'maxkb-fde',           '9 章体系 · 从 AI 落地定位到 5 大企业场景'),
    ('deep-learning-special','deep-learning',        '9 章讲解 + 7 大实验 + 工业产线案例'),
    ('object-detection-special','object-detection',  '30 篇论文精读 + 9 张架构图 + 6 个开题方向'),
    ('enterprise-scenarios','enterprise-scenarios',   '高校/教育/医院/政务/企业 5 大场景实战')
  ) AS v(slug, fname, caption) ON c.slug = v.slug
ON CONFLICT (course_id, media_type) WHERE is_primary = TRUE
DO UPDATE SET image_url = EXCLUDED.image_url, caption = EXCLUDED.caption, updated_at = NOW();

-- ---------- 2. 课程介绍视频位（预留占位，后台可填链接） ----------
-- 说明：服务器无视频生成能力，故预置「视频位」。
--       后台在「课程管理 → 介绍视频」粘贴 B站/YouTube 链接即自动解析并嵌入播放。
INSERT INTO course_media (course_id, media_type, title, caption, sort_order, is_primary)
SELECT c.id, 'intro_video', v.title, v.caption, 20, TRUE
  FROM courses c
  JOIN (VALUES
    ('maxkb-fde-basic',          'MaxKB FDE 教学实战课 · 课程介绍', '8 分钟讲清这门课学什么、怎么学'),
    ('deep-learning-special',     '深度学习专题 · 课程介绍',       '9 章 + 7 实验的学习路线与配套资源'),
    ('object-detection-special', '目标检测专题 · 课程介绍',       '从检测器架构到发论文的完整路径'),
    ('enterprise-scenarios',     '5 大企业场景实战包 · 介绍',      '真实需求画像与 ROI 测算方法')
  ) AS v(slug, title, caption) ON c.slug = v.slug
ON CONFLICT (course_id, media_type) WHERE is_primary = TRUE
DO UPDATE SET title = EXCLUDED.title, caption = EXCLUDED.caption, updated_at = NOW();

-- ---------- 3. 站内示意图挂到对应课时 ----------
INSERT INTO course_lesson_media (lesson_id, image_url, caption, anchor, sort_order)
SELECT l.id, v.img, v.cap, v.anchor, v.so
  FROM course_lessons l
  JOIN courses c ON c.id = l.course_id
  JOIN (VALUES
    -- 主课
    ('maxkb-fde-basic', 30, 'assets/images/02_RAG原理流程图.png',
     'RAG 检索增强生成：切分 → 向量化 → 检索 → 重排 → 生成', '召回/重排/生成三段式链路图', 10),
    ('maxkb-fde-basic', 50, 'assets/images/03_工作流编排.png',
     '可视化工作流：从 Prompt 到 Agent 的渐进式编排', '节点编排示意', 10),
    ('maxkb-fde-basic', 60, 'assets/images/05_MCP工具生态.png',
     'MCP 工具生态：Host / Client / Server 架构', 'MCP 生态全景', 10),
    ('maxkb-fde-basic', 70, 'assets/images/04_三层架构图.png',
     '企业级部署三层架构：应用层 / 编排层 / 模型层', '部署架构分层', 10),
    ('maxkb-fde-basic', 80, 'assets/images/06_五大场景对比.png',
     '5 大企业场景对比：需求、方案与 ROI 差异', '场景横向对比', 10),
    ('maxkb-fde-basic', 10, 'assets/images/01_五维能力雷达图.png',
     'FDE 能力模型：技术 / 交付 / 业务 / 客户 / 商业五维', 'FDE 能力雷达', 10),
    -- 深度学习
    ('deep-learning-special', 10, 'assets/images/07_深度学习课程体系.png',
     '深度学习课程体系：CNN / RNN / Transformer / GAN 四大模块', '课程体系全景图', 10),
    -- 目标检测
    ('object-detection-special', 10, 'assets/images/08_检测器通用架构.png',
     '检测器通用架构：Backbone → Neck → Head', '三段式通用架构', 10),
    ('object-detection-special', 20, 'assets/images/13_YOLO实时检测演进.png',
     'YOLO 实时检测演进：从 v1 网格回归到 v8 Anchor-free', '版本演进脉络', 10),
    ('object-detection-special', 30, 'assets/images/16_目标检测研究脉络.png',
     '近三年目标检测研究脉络与代表工作', '论文脉络图', 10),
    ('object-detection-special', 60, 'assets/images/10_DETR端到端训练.png',
     'DETR 端到端训练流程与匈牙利匹配', 'DETR 训练流程', 10),
    ('object-detection-special', 60, 'assets/images/11_DETR三大改进对比.png',
     'DETR 三大改进：DN 去噪 / CDN 对比去噪 / MQ 混合查询', '改进对比', 20),
    ('object-detection-special', 80, 'assets/images/12_RT-DETR混合编码器.png',
     'RT-DETR 高效混合编码器：AIFI + CCFM', '混合编码器结构', 10),
    ('object-detection-special', 80, 'assets/images/09_三条技术路线对比.png',
     '三条技术路线对比：CNN / Transformer / 混合', '技术路线对比', 20),
    ('object-detection-special', 30, 'assets/images/14_开放词汇检测三范式.png',
     '开放词汇检测三范式：CLIP 分类 / 文本嵌入 / Grounding', '开放词汇范式', 20),
    ('object-detection-special', 40, 'assets/images/15_小目标检测难点.png',
     '小目标检测难点与缓解手段', '小目标问题分析', 10)
  ) AS v(slug, so, img, cap, anchor, so2) ON c.slug = v.slug AND l.sort_order = v.so
ON CONFLICT DO NOTHING;

-- ---------- 4. 课时正文里插入配图引用（Markdown 图片语法） ----------
-- 说明：把配图插到正文合适位置（放在「核心内容」小节之后）
UPDATE course_lesson_contents cc
   SET content_body = regexp_replace(
         cc.content_body,
         '(## 核心内容\n)',
         E'\\1\n\\n![插图](' || lm.image_url || ')\n\n*' || lm.caption || '*\n',
         'g')
  FROM course_lesson_media lm
 WHERE lm.lesson_id = cc.lesson_id
   AND lm.caption IS NOT NULL;
