-- ==========================================================
-- 其余课程内容种子 · 2027-01-01
-- 主课（MaxKB FDE）与场景包此前只有标题无正文，本轮补上可用内容骨架。
-- ⚠️ 幂等：ON CONFLICT (lesson_id) DO UPDATE
-- ==========================================================

-- ---------- 主课 8 课时（对应站内 chapters 表的真实章节）----------
INSERT INTO course_lesson_contents
  (lesson_id, content_type, content_body, content_json, attachments, estimated_minutes, allow_download)
SELECT l.id,
       CASE WHEN l.kind IN ('practice','scene') THEN 'practice' ELSE 'doc' END,
       CASE
         WHEN l.sort_order = 10 THEN E'## 本章目标\n\n理解 MaxKB 在企业 AI 落地中的位置与价值，掌握 18 学时学习路径的完整地图。\n\n## 核心内容\n\n### 1.1 FDE 是什么\n\nFDE（Forward Deployed Engineer，前置交付工程师）不是售前顾问，也不是外包开发 —— **是把产品真正部署到客户生产环境、并让业务跑起来的那一类工程师**。\n\n三者的区别：\n\n| 角色 | 交付物 | 关注点 |\n|---|---|---|\n| 售前 | 方案 PPT | 能不能签单 |\n| 交付 | 部署文档 | 能不能上线 |\n| **FDE** | **可用的业务系统 + 可复制的方法论** | **业务有没有真的用起来** |\n\n### 1.2 18 学时学习路径\n\n```\n第 1-2 章  认知与准备（环境、模型 API）\n第 3-6 章  四大技术底座（RAG / LangChain / Workflow / MCP）\n第 7 章    6 步端到端实操\n第 8 章    5 大企业场景与 ROI 测算\n```\n\n理论 30% + 实操 50% + 场景 20% —— 实操占比过半是刻意设计：\n**AI 落地的瓶颈从不是理解原理，而是第一次跑通。**\n\n### 1.3 你将获得什么\n\n- 一套可复用的企业 AI 落地方法论（不是某个产品的说明书）\n- 6 个端到端实战（每个都能直接搬到自己的场景）\n- 5 大行业的真实需求画像与 ROI 测算模板\n\n## 本章小结\n\n先搞清楚「你在解决什么问题」，再学工具。工具会过时，方法论不会。'
         WHEN l.sort_order = 20 THEN E'## 本章目标\n\n完成本地环境搭建，确保后续每一步实操都有可运行的环境。\n\n## 核心内容\n\n### 2.1 硬件选型\n\n| 场景 | 最低配置 | 推荐配置 |\n|---|---|---|\n| 本地开发 | 4 核 8G | 8 核 16G |\n| 嵌入小模型 | 8G 显存 | 12G+ 显存 |\n| 纯 API 模式 | 2 核 4G | 4 核 8G |\n\n**先跑通再优化** —— 绝大多数场景用云端 API + 本地 Docker 即可，不需要一开始就买卡。\n\n### 2.2 Docker 安装与镜像拉取\n\n```bash\n# 拉取官方镜像\ndocker pull 1panel/maxkb\n\n# 启动\ndocker run -d --name maxkb -p 8080:8080 \\\n  -v /path/to/maxkb:/opt/maxkb/data \\\n  1panel/maxkb\n```\n\n关键点：**数据卷必须挂出来**，否则容器重建内容全丢。\n\n### 2.3 模型 API 申请\n\n- 国内：通义千问 / DeepSeek / 智谱 GLM / Kimi\n- 国外：OpenAI / Anthropic / Gemini\n- 本地：Ollama（离线场景）\n\n**建议**：主流程用国内 API 降延迟，关键节点留本地模型兜底。\n\n### 2.4 环境自检清单\n\n- [ ] Docker 正常，`docker ps` 能看到 maxkb\n- [ ] 浏览器能打开 8080 端口\n- [ ] 模型 API Key 已配置并能调用成功\n- [ ] 数据卷路径已确认且可写\n\n> 配套资源：Docker 一键部署脚本（见附件）'
         WHEN l.sort_order = 30 THEN E'## 本章目标\n\n从 0 到 1 理解 RAG 范式，掌握召回、重排、生成三大核心环节。\n\n## 核心内容\n\n### 3.1 为什么需要 RAG\n\n大模型的问题：**不知道你公司的私有知识**，且**会编**。\n\nRAG 的作用：把「私有知识」放进上下文，把「生成」建立在检索到的真实内容之上。\n\n### 3.2 核心链路\n\n```\n文档 → 切分(chunking) → 向量化(embedding) → 向量库\n                                                    ↓\n用户问题 → 向量化 → 相似度检索 → 重排(rerank) → 拼进 prompt → 大模型 → 答案\n```\n\n### 3.3 切分策略\n\n| 策略 | 适用 | 注意 |\n|---|---|---|\n| 定长切分 | 结构规整 | **会切断语义** |\n| 按段落切分 | 有明确段落结构 | 通用性最好 |\n| 语义切分 | 语义连贯要求高 | 成本高 |\n| 父子块 | 需要完整上下文 | 实现复杂 |\n\n**关键**：切分粒度要匹配问答粒度。问「怎么部署」和问「8080 端口是什么」需要的块大小完全不同。\n\n### 3.4 召回 vs 重排\n\n- **召回**：向量检索，快速但不够准（Top 50）\n- **重排**：交叉编码器精排，慢但准（Top 3-5）\n\n两者配合：**召回 50 → 重排 5 → 送入上下文**，这是当前性价比最高的组合。\n\n### 3.5 效果调优顺序\n\n1. 先看**检索到了什么**（不是先调 prompt）\n2. 检索不准 → 调切分 / 换 embedding 模型 / 加 rerank\n3. 检索对了但答错 → 调 prompt / 换模型\n\n> ⚠️ 90% 的 RAG 效果问题在第 1 步就能定位。\n\n> 配套资源：切分策略对比实验脚本'
         WHEN l.sort_order = 40 THEN E'## 本章目标\n\n掌握 LangChain 六大组件，理解 MaxKB 如何在其上做了工程化封装。\n\n## 核心内容\n\n### 4.1 LangChain 六大组件\n\n| 组件 | 作用 | MaxKB 对应 |\n|---|---|---|\n| Model | 模型调用抽象 | 模型接入 |\n| Prompt | 提示词模板 | 提示词配置 |\n| Retriever | 检索器 | 知识库检索 |\n| Chain | 调用链 | 工作流 |\n| Memory | 记忆 | 会话变量 |\n| Agent | 智能体 | 智能体 |\n\n### 4.2 为什么 MaxKB 不直接让你写 LangChain\n\nLangChain 灵活但**学习曲线陡**，且样板代码多。MaxKB 做了三件事：\n\n1. **可视化编排** —— 拖拽代替写链\n2. **工程化封装** —— 内置重试、超时、限流\n3. **开箱即用** —— 预置 RAG 检索模板\n\n**什么时候该回到 LangChain**：需要自定义检索逻辑、复杂 Agent 循环、或与既有代码深度集成时。\n\n### 4.3 组件选型建议\n\n- 简单问答 → 直接用知识库检索\n- 需要多步处理 → 工作流\n- 需要自主决策 → 智能体\n- 需要外部工具 → 智能体 + MCP\n\n### 4.4 调试要点\n\n- 每个节点单独测试输入输出\n- 观察实际传给模型的 prompt（不是模板，是渲染后的）\n- 变量类型：字符串 vs 数组 vs 对象，格式错误会导致静默失败\n\n> 配套资源：六大组件对照速查表'
         WHEN l.sort_order = 50 THEN E'## 本章目标\n\n掌握可视化工作流编排，从 Prompt 到 Agent 的渐进式升级路径。\n\n## 核心内容\n\n### 5.1 为什么用工作流\n\nPrompt 只能表达「一次问答」，**工作流能表达「一段业务逻辑」**。\n\n拖拽编排的价值：\n- 业务人员能看懂并微调\n- 复杂逻辑可版本化、可复用\n- 调试时能定位到具体节点\n\n### 5.2 节点类型\n\n| 节点 | 作用 |\n|---|---|\n| 开始/结束 | 入口出口 |\n| 知识库检索 | RAG 召回 + 重排 |\n| LLM 对话 | 生成与推理 |\n| 代码执行 | 自定义处理逻辑 |\n| 条件分支 | 路由判断 |\n| 文档解析 | 抽取结构化信息 |\n| HTTP 请求 | 调外部 API |\n\n### 5.3 从 Prompt 到 Agent 的升级路径\n\n```\nPrompt（单轮问答）\n  ↓ 需要多步 → 工作流（固定路径，可控）\n  ↓ 需要自主决策 → Agent（动态路径，灵活）\n  ↓ 需要外部能力 → Agent + MCP 工具\n```\n\n**渐进升级，不要一步到位** —— 固定路径的工作流在生产环境更稳定。\n\n### 5.4 条件分支设计\n\n分支条件用**结构化输出**而非自然语言判断：\n\n- ✅ 让模型输出 JSON `{"intent": "refund", "confidence": 0.92}`\n- ❌ 让模型输出「是/否」再字符串匹配\n\n后者阈值不可控、难调试。\n\n### 5.5 常见坑\n\n- 节点间变量名写错 → 静默传空\n- 循环没有终止条件 → 死循环\n- 大输出直接串联 → token 爆炸\n\n> 配套资源：5 个典型工作流模板'
         WHEN l.sort_order = 60 THEN E'## 本章目标\n\n理解 MCP 协议（2024 年开源协议），让 LLM 能调用任意外部系统。\n\n## 核心内容\n\n### 6.1 MCP 解决什么问题\n\nLLLM 想查数据库、调内部 API、发邮件 —— 传统做法是每个场景写一段对接代码。\n\nMCP（Model Context Protocol）：**把「工具」标准化，让任何 MCP 客户端都能直接用**。\n\n类比：MCP 之于 AI ≈ USB 之于外设。\n\n### 6.2 三个核心概念\n\n| 概念 | 含义 |\n|---|---|\n| **Tools** | 可被调用的函数（带 JSON Schema） |\n| **Resources** | 可读取的上下文数据 |\n| **Prompts** | 预定义的提示词模板 |\n\n### 6.3 架构\n\n```\nMCP Host（MaxKB / Claude Desktop / IDE）\n   │\n   ├─ MCP Client ──→ MCP Server A（数据库工具）\n   └─ MCP Client ──→ MCP Server B（企业 API 工具）\n```\n\n### 6.4 接入一个 MCP Server\n\n配置示例（JSON）：\n\n```json\n{\n  "mcpServers": {\n    "mysql": {\n      "command": "npx",\n      "args": ["-y", "@modelcontextprotocol/server-mysql"],\n      "env": { "MYSQL_HOST": "10.0.0.5", "MYSQL_DATABASE": "crm" }\n    }\n  }\n}\n```\n\n### 6.5 安全红线\n\n- MCP Server 能做什么，**完全取决于你给它的权限**\n- 只读工具与写操作工具要分级\n- 生产环境务必限制数据库账号权限\n- 敏感写操作加人工确认节点\n\n### 6.6 什么时候用 MCP\n\n✅ 需要接企业内部系统（CRM / ERP / 工单）\n✅ 需要跨平台复用同一套工具\n❌ 只有一个固定场景 → 直接写工作流更简单\n\n> 配套资源：3 个常用 MCP Server 配置清单'
         WHEN l.sort_order = 70 THEN E'## 本章目标\n\n走通 6 步端到端实操：Docker 部署 → 模型接入 → 知识库 → 应用调试 → 发布嵌入 → 效果验收。\n\n## 核心内容\n\n### 7.1 六步全景\n\n| 步骤 | 产出 | 常见卡点 |\n|---|---|---|\n| 1 部署 | 可访问的实例 | 端口占用 / 数据卷 |\n| 2 模型接入 | 能对话 | Key 格式 / 网络 |\n| 3 知识库 | 能问答 | 切分 / embedding |\n| 4 应用调试 | 可用 | 召回不准 |\n| 5 发布嵌入 | 对外服务 | 域名 / 鉴权 |\n| 6 效果验收 | 指标达标 | **没有评测集** |\n\n### 7.2 第 3 步细节：知识库配置\n\n- 文档 → 切分 → 向量化 → 索引\n- 建议先用 3-5 篇小文档验证链路通畅，再导入全量\n- 切分粒度建议 500-800 字符（中文），重叠 10-15%\n\n### 7.3 第 4 步细节：调试顺序\n\n1. 检索节点单独测 —— 看召回结果是否相关\n2. 再看完整链路 —— 看最终答案\n3. 对比「直接问模型」和「走知识库」—— 验证 RAG 是否真的有增益\n\n### 7.4 第 6 步细节：验收怎么做\n\n**建 20-50 条真实问题的评测集**，每条标注标准答案：\n\n- 命中率：检索是否召回了正确内容\n- 准确率：答案是否符合标准答案\n- 无害性：有没有编造\n\n**没有评测集的验收是自欺欺人**。\n\n### 7.5 交付检查清单\n\n- [ ] Docker 部署脚本可重跑\n- [ ] 知识库导入说明（含切分参数）\n- [ ] 20 条评测集 + 验收结果\n- [ ] 嵌入代码片段（iframe / API）\n- [ ] 常见问题与排查手册\n\n> 配套资源：完整部署脚本 + 评测集模板'
         WHEN l.sort_order = 80 THEN E'## 本章目标\n\n看 5 大企业场景的真实需求画像与 ROI 测算方法。\n\n## 核心内容\n\n### 8.1 五个场景\n\n| 场景 | 核心痛点 | 关键指标 |\n|---|---|---|\n| 高校客服 | 招生季咨询量激增 | 响应时长 / 自助率 |\n| 教师备课 | 重复劳动占用课时 | 备课时间节省 |\n| 文献精读 | 海量论文筛选耗时 | 阅读吞吐量 |\n| 企业知识库 | 内部知识散落难找 | 检索命中率 |\n| 医院导诊 | 分诊压力大 | 导诊准确率 |\n\n### 8.2 ROI 测算模板\n\n```\n年节省工时 = 涉及人数 × 每人每周节省分钟 × 48 周\n年度收益   = 年节省工时 × 人力成本(元/小时)\n投入成本   = 许可费 + 实施费 + 运维费\nROI        = (年度收益 - 投入成本) / 投入成本\n```\n\n### 8.3 落地要点（按场景）\n\n**高校客服**：\n- 先做「高频问题 Top 50」\n- 复杂问题必须转人工\n- 招生季前 1 个月上线\n\n**教师备课**：\n- 用课程大纲 + 教材建知识库\n- 输出需人工复核（学术诚信）\n- 按学科建子知识库\n\n**文献精读**：\n- 用 arXiv API + PDF 解析\n- 输出结构化摘要 + 方法对比表\n- 保留原文链接便于溯源\n\n**企业知识库**：\n- 按部门划分知识库，权限隔离\n- 文档定期更新（知识库不过期是最大挑战）\n- 接入内部系统走 MCP\n\n**医院导诊**：\n- 知识库来源必须权威（院内规范）\n- 分诊建议只做参考，不做诊断\n- 全流程留痕\n\n### 8.4 通用方法论\n\n```\n选高频场景 → 定评测集 → 小步上线 → 量化收益 → 复制到下一场景\n```\n\n**先证明一个场景，再复制到十个** —— 这比一次做十个更靠谱。\n\n> 配套资源：5 大场景需求访谈提纲 + ROI 测算表模板'
       END,
       '{}'::jsonb,
       '[]'::jsonb,
       CASE l.sort_order
         WHEN 10 THEN 30  WHEN 20 THEN 60  WHEN 30 THEN 60  WHEN 40 THEN 60
         WHEN 50 THEN 90  WHEN 60 THEN 60  WHEN 70 THEN 240 WHEN 80 THEN 60
       END,
       TRUE
  FROM course_lessons l
  JOIN courses c ON c.id = l.course_id
 WHERE c.slug = 'maxkb-fde-basic'
   AND l.sort_order BETWEEN 10 AND 80
ON CONFLICT (lesson_id) DO UPDATE SET
  content_type=EXCLUDED.content_type,
  content_body=EXCLUDED.content_body,
  estimated_minutes=EXCLUDED.estimated_minutes,
  updated_at=NOW();

-- ---------- 5 大场景包 ----------
INSERT INTO course_lesson_contents
  (lesson_id, content_type, content_body, content_json, attachments, estimated_minutes, allow_download)
SELECT l.id, 'practice',
       E'## 场景实战：' || l.title || E'\n\n### 场景背景\n\n本实战来自 5 大企业场景包之一，采用「真实需求 → 知识库设计 → 工作流编排 → 效果验收」四步法。\n\n### 实施步骤\n\n1. **需求澄清**：与业务方对齐高频问题 Top 20，确认可交付边界\n2. **知识库建设**：收集权威资料，切分入库（重叠 10-15%）\n3. **工作流编排**：检索 → 生成 → 条件分支 → 人工确认\n4. **效果验收**：用 20 条评测集量化，达标再推广\n\n### 交付物\n\n- 可运行的 MaxKB 应用（含嵌入代码）\n- 知识库配置说明（含切分参数）\n- 评测集与验收报告\n\n### 常见坑\n\n- 知识库来源不够权威 → 答案不可信\n- 没有评测集 → 效果无法量化\n- 一上来做全量 → 范围失控\n\n> 配套资源：场景需求访谈提纲 + ROI 测算表模板',
       '{}'::jsonb, '[]'::jsonb, 120, TRUE
  FROM course_lessons l
  JOIN courses c ON c.id = l.course_id
 WHERE c.slug = 'enterprise-scenarios'
ON CONFLICT (lesson_id) DO UPDATE SET
  content_type=EXCLUDED.content_type,
  content_body=EXCLUDED.content_body,
  estimated_minutes=EXCLUDED.estimated_minutes,
  updated_at=NOW();
