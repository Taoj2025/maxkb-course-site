-- ==========================================================
-- 大语言模型专题 · 课程种子 · 2027-01-02
--
-- 面向「要把大模型真正用起来」的工程师：
--   原理（语言模型 / 分词 / Transformer / 预训练）
--   → 后训练（SFT / LoRA / 偏好对齐）
--   → 生态（开源中文模型怎么选、公开资料去哪拿）
--   → 工程（推理部署 / 上下文工程 / RAG）
--   → 评测与安全（怎么证明它变好了）
--
-- 本文件包含：课程本体 + 9 章课时 + 9 份课时正文 + 标签 + 统计 + 媒体位 + 配图。
--
-- ⚠️ 幂等：
--   · 课时用 ON CONFLICT (course_id, title) DO NOTHING + 去重 DELETE
--   · 课时正文用 ON CONFLICT (lesson_id) DO UPDATE
--   · 标签 / 统计 / 媒体均带冲突处理
--   重复执行不产生重复数据，也不会删掉学员的学习进度。
--
-- ⚠️ 定价：本课程自带定价（¥299 / standard 起），不依赖 seed-marketplace.sql。
--
-- ⚠️ 正文里引用的公开资料（GitHub / Gitee）已于 2027-01-02 逐条核对：
--    GitHub 仓库经 GitHub API 返回 200，许可见括号内标注；
--    Gitee 仓库为国内可访问的镜像 / 教程仓库。
-- ==========================================================

-- ---------- 1. 课程本体 ----------
INSERT INTO courses
  (slug, title, subtitle, description, icon, category, level, lessons_count,
   duration, min_plan, is_published, is_public, price, sort_order, cover_url)
VALUES
  ('llm-fundamentals',
   '大语言模型专题',
   '从下一个词的概率到能上生产的 RAG · 9 章 + 10 张自绘图',
   '把大模型从「会用」讲到「会选、会调、会部署、会证明有效」。9 章按原理 → 后训练 → 开源生态 → 工程落地 → 评测安全的顺序推进：语言模型与分词打地基，Transformer 注意力手算一遍，缩放定律讲清预训练的成本结构，后训练三件套（SFT / LoRA / 偏好对齐）落到可交付的微调方案，开源生态一章把 GitHub / Gitee 上可读可跑的公开仓库列成路线图，推理部署、上下文工程与 RAG 解决上线问题，最后用四维评测和安全红线收口。每章配自绘原理图与可复现的动手任务，附公开仓库清单，读完能自己判断「该训还是该调、该换模型还是改上下文」。',
   '🧠', 'topic', 'intermediate', 9, '16 学时', 'standard', TRUE, FALSE, 299, 35,
   'assets/images/courses/llm.jpg')
ON CONFLICT (slug) DO UPDATE SET
  title=EXCLUDED.title, subtitle=EXCLUDED.subtitle, description=EXCLUDED.description,
  icon=EXCLUDED.icon, category=EXCLUDED.category, level=EXCLUDED.level,
  lessons_count=EXCLUDED.lessons_count, duration=EXCLUDED.duration,
  min_plan=EXCLUDED.min_plan, price=EXCLUDED.price,
  is_published=EXCLUDED.is_published, is_public=EXCLUDED.is_public,
  sort_order=EXCLUDED.sort_order, cover_url=EXCLUDED.cover_url, updated_at=NOW();

-- ---------- 2. 9 章课时 ----------
INSERT INTO course_lessons
  (course_id, title, description, kind, duration, min_plan, sort_order)
SELECT c.id, v.title, v.descr, v.kind, v.dur, 'standard', v.so
  FROM courses c
  CROSS JOIN (VALUES
    (E'第 1 章 · 语言模型：下一个词的概率', E'建立底层认知：语言模型到底在算什么，四个时代怎么走到自注意力，以及它和「搜索引擎式问答」的差别。', E'doc', E'1.5h', E'standard', 10),
    (E'第 2 章 · 分词与成本：模型眼里的字', E'搞清 token 怎么切、为什么中文与代码的 token 数差这么多，把计费、上下文预算、检索粒度三笔账一次算清。', E'doc', E'2h', E'standard', 20),
    (E'第 3 章 · Transformer 架构解剖与注意力手算', E'把自绘解剖图拆成可数的零件，手算一遍 Q·K·V 注意力，理解残差流、位置编码与 KV 投影各自解决什么问题。', E'doc', E'2h', E'standard', 30),
    (E'第 4 章 · 预训练与缩放定律：数据、算力、参数', E'理解预训练的目标与成本结构，用 Chinchilla 修正算清「同算力下小模型更划算」，并跑通一个最小训练闭环。', E'practice', E'2h', E'standard', 40),
    (E'第 5 章 · 后训练三件套：SFT、LoRA、偏好对齐', E'把「会说话」调成「听指挥」：SFT 数据怎么写、LoRA 怎么挂适配器、偏好对齐怎么用成对偏好数据，三步各自的成本与坑。', E'practice', E'2h', E'standard', 50),
    (E'第 6 章 · 开源模型生态与公开资料路线图', E'中文开源模型怎么选、怎么试：GitHub 官方仓库、训练推理框架、Gitee 上的中文教程，串成三条按目标分好的自学路线。', E'doc', E'2h', E'standard', 60),
    (E'第 7 章 · 推理与部署：量化、KV Cache 与引擎选型', E'同一份权重的部署空间比训练侧大得多：显存怎么省、吞吐怎么上、vLLM 与 llama.cpp 各自适合什么场景。', E'practice', E'2h', E'standard', 70),
    (E'第 8 章 · 上下文工程与 RAG：把预算花在刀刃上', E'上下文是有限预算：切分、向量化、召回、重排、拼装的链路与三个常见坑，以及必须量化的三个数。', E'practice', E'2h', E'standard', 80),
    (E'第 9 章 · 评测与安全：怎么证明它变好了', E'能力、业务、安全、成本四维评测怎么建，幻觉、越狱、注入三类风险怎么防，上线前必须回答的五个问题。', E'doc', E'2h', E'standard', 90)
  ) AS v(title, descr, kind, dur, min_plan, so)
 WHERE c.slug = 'llm-fundamentals'
ON CONFLICT (course_id, title) DO NOTHING;

-- 去重保障：唯一约束已建（idx_lessons_course_title），此处再清一次历史脏数据
DELETE FROM course_lessons a
 USING course_lessons b
 WHERE a.id > b.id
   AND a.course_id = b.course_id
   AND a.title = b.title;

-- ---------- 3. 9 章课时正文 ----------
--
-- ⚠️ 用 CTE（带列名的 VALUES）而不是 JOIN (VALUES ...) AS v(...)：
--    PostgreSQL 里普通 JOIN 的右值不接受带列别名列表的 (VALUES ...)，
--    写出来直接报 "syntax error at or near WHERE"；用 CROSS JOIN 又会变成
--    笛卡尔积，ON CONFLICT 随即报 "cannot affect row a second time"。
WITH vb(so, ct, body, mins) AS (VALUES
  (10, E'doc', E'## 本章目标\n\n建立底层认知：**语言模型 = 给定前文，算出下一个词的概率分布**。本章结束时，你能解释「为什么大模型能写代码却会编造事实」，也能说清 n-gram 到 Transformer 的四步演进。\n\n![图：语言模型在算什么](assets/images/llm-01_语言模型在算什么.png)\n\n## 核心内容\n\n### 1.1 一句话定义与训练目标\n\n给定前文 w1…w(i-1)，模型输出下一个 token 的概率分布；整句的概率是各步条件概率之积。训练目标就是交叉熵 —— 让模型在真实语料上「猜下一个词」猜得越准越好。\n\n**这个目标只有一个副作用：模型学会了「像」人类文本，而不是「是」真的。** 幻觉不是 bug，是目标函数的直接产物 —— 所以后面必须用检索、引用、拒答与人工复核去补。\n\n### 1.2 四个时代\n\n| 时代 | 代表 | 能力 | 硬伤 |\n|---|---|---|---|\n| 计数时代 | N-gram | 频次统计 | 稀疏，组合泛化为零 |\n| 分布式 | Word2Vec | 词向量 | 一个词只有一个静态向量 |\n| 序列模型 | RNN / LSTM | 按步递归 | 长程依赖衰减、不能并行 |\n| 自注意力 | Transformer | 全连接注意力 | 算力贵、需海量语料 |\n\n### 1.3 与检索问答的区别\n\n- 检索问答：**找得到**才能答 —— 知识在库里，答不出来就查不到。\n- 语言模型：**先猜**再答 —— 知识被压进权重，答不出来时会「顺口编」。\n\n**所以企业场景里两者不是二选一：RAG 给证据，模型给表达。**\n\n## 操作过程 · 三步判断一个需求该用哪种\n\n1. 答案是否必须**可溯源**（数字、法条、合同条款）→ 必须 RAG + 引用\n2. 答案是否需要**跨文档归纳与改写** → 语言模型为主，RAG 供料\n3. 是否允许**接受不完整回答** → 纯模型 + 强提示词即可\n\n## 本章小结\n\n记住三句：**目标是最优化下一个词的概率；能力来自统计，幻觉来自同一个统计；可溯源的需求必须外挂检索。**\n\n> 延伸阅读（公开仓库，已核对）：`karpathy/nanoGPT`（MIT，GPT-2 复现，最小可读）、`karpathy/minGPT`（MIT，300 行读懂 GPT）、`karpathy/llm.c`（MIT，纯 C/CUDA 训练，零框架依赖）。',
    90),
  (20, E'doc', E'## 本章目标\n\n搞清三件事：**模型眼里的字怎么切、一次调用要花多少钱、上下文窗口怎么被吃掉。** 本章结束后，你能解释为什么同一段中文和英文的 token 数能差两三倍。\n\n![图：Tokenizer 与成本](assets/images/llm-02_Tokenizer与成本.png)\n\n## 核心内容\n\n### 2.1 分词的四步\n\n原文 → 预分词（按空格 / 标点 / 汉字）→ 词表查表 → id 向量。**分词器是模型的一部分** —— 换模型就等于换分词规则，历史里的 token 也就对不上了。\n\n### 2.2 切得碎意味着什么\n\n| 现象 | 原因 | 后果 |\n|---|---|---|\n| 英文一个词 1~2 token | 词表按常见词建 | 便宜 |\n| 中文一个汉字 1~2 token | 中文词表大 | 偏贵 |\n| 代码符号大量单 token | 标点单独建表 | 代码上下文最容易撑爆窗口 |\n\n**经验值：中文站的 token 预算按「字数 × 1.6」估，英文按「单词数 × 1.3」估，代码按「行数 × 12」估。**\n\n### 2.3 三笔账\n\n1. **计费账**：输入 token + 输出 token，注意缓存命中与未命中差价可以到数倍\n2. **上下文账**：系统提示 + 工具定义 + 历史 + 检索片段 + 输出预留，五项抢同一个窗口\n3. **效果账**：切得稀碎 → 同样的意思占更多位置 → 长文本任务先崩\n\n## 操作过程 · 用真实 tokenizer 量一遍\n\n1. 取你知识库里的 100 个真实 chunk\n2. 用目标模型的 tokenizer 逐个切，统计平均 / P95 token 数\n3. **检索粒度按这个数定，不按字数定** —— 这是本章最值钱的一条\n\n```python\nfrom transformers import AutoTokenizer\ntok = AutoTokenizer.from_pretrained(\"Qwen/Qwen3-0.6B\")\nlens = [len(tok.encode(c)) for c in chunks]\nprint(sum(lens) / len(lens), sorted(lens)[int(len(lens) * 0.95)])\n```\n\n## 本章小结\n\n**先量 token，再谈成本与上下文。** 分词器决定账单，也决定你的检索粒度。\n\n> 延伸阅读（公开仓库，已核对）：`huggingface/tokenizers`（Apache-2.0，分词器实现，读 Rust 版最快）、`huggingface/transformers`（Apache-2.0，AutoTokenizer 入口）。',
    90),
  (30, E'doc', E'## 本章目标\n\n把 Transformer 拆成可数的零件，并**手算一遍注意力** —— 算过一次，就不会再被「注意力机制」这四个字糊弄过去。\n\n![图：Transformer 解剖图](assets/images/llm-03_Transformer解剖图.png)\n\n### 3.1 一层里有什么\n\n自回归 LLM 只用 Decoder 半边（去掉交叉注意力），每层两块：\n\n1. **自注意力**：token 之间横向交换信息\n2. **前馈网络**：每个位置独立地做非线性变换\n\n外面包着残差连接与 LayerNorm —— 残差让梯度不消失，层数才能堆到几十上百层。\n\n### 3.2 注意力三步走\n\n![图：注意力三步走](assets/images/llm-04_注意力三步走.png)\n\n1. **打分**：score = Q · K^T / √d_k（除 √d_k 是为了不让维度大时数值爆炸）\n2. **归一**：softmax(score)，再用因果掩码把未来位置压成 -∞\n3. **加权**：output = Σ wi · Vi\n\n**手算一遍**：句子「今天 / 天气 / 很 / 好」，query 取最后一个「好」，得到的权重大致是 0.06 / 0.14 / 0.71 / 0.09 —— 模型在这里判断出「很」是最相关的修饰语。多头的意义在于同一个词在不同头里关注不同东西（有的盯句法、有的盯指代）。\n\n### 3.3 三条关键路径\n\n- **残差流**：每层都在「加回去」，梯度不消失 → 层数可堆\n- **位置编码**：注意力本身没有顺序概念，靠位置信息把顺序补回来\n- **KV 投影**：Q/K/V 三路投影，决定注意力能不能被缓存复用（→ 直接决定推理成本）\n\n## 操作过程 · 读源码三步\n\n1. 打开 `karpathy/nanoGPT` 的 `model.py`，只看 `CausalSelfAttention` 一个类\n2. 把每一行对应回上面的三步，标出 Q/K/V 投影与掩码那一行\n3. 再看 `generate` 函数里的 KV cache —— 你就掌握了现代 LLM 推理的主干\n\n## 本章小结\n\n**Transformer = 残差流 + 注意力（横向交流）+ FFN（纵向加工）**。看懂这三样，论文里的绝大多数改动都能定位到它改了哪一块。\n\n> 延伸阅读：`Attention Is All You Need`（arXiv:1706.03762，https://arxiv.org/abs/1706.03762）、`karpathy/nanoGPT`（MIT，model.py 值得逐行读）。',
    120),
  (40, E'practice', E'## 本章目标\n\n理解预训练的目标与成本结构，并**跑通一个最小训练闭环** —— 从拉数据到看到 loss 下降，完整走一遍。\n\n![图：预训练与缩放定律](assets/images/llm-05_预训练与缩放定律.png)\n\n## 核心内容\n\n### 4.1 训练目标只有一个\n\n把语料切成 token 流，让模型在每个位置预测下一个 token，用交叉熵更新权重。**并行友好**是 Transformer 相对 RNN 的关键优势：一次前向能同时算成千上万个位置的预测。\n\n### 4.2 规模三角与 Chinchilla 修正\n\n- 数据（token 数）、算力（FLOPs ≈ 6 × 参数量 × token 数）、参数（模型容量）三者必须一起涨\n- Chinchilla（2022）指出：同算力下，「参数巨大 + 数据不足」的模型不如「参数较小 + 数据充足」\n- 经验配比：**训练 token 数 ≈ 20 × 参数量**\n\n**对团队的含义**：不要自己从零预训练。算力预算不够时，同算力下小模型 + 好数据 + 认真后训练，才是能打出的最优解。\n\n### 4.3 语料比参数更值钱\n\n去重、过滤低质、混入代码与中文 —— 这三件事对效果的贡献，超过把模型再放大一倍。\n\n## 操作过程 · 最小训练闭环（半天）\n\n1. 克隆 `karpathy/nanoGPT`（MIT）\n2. 下载一份小语料，准备 `train.py` 与 `config` 两个文件\n3. 先在 CPU 上跑 200 步把 loss 曲线跑出来，再上 GPU 跑完整训练\n4. **产出**：一条 loss 曲线 + 一段采样输出 + 一份「我改了哪一项、效果变化多少」的记录\n\n## 本章小结\n\n预训练是一台烧钱机器，团队的正确姿势是**选对底座、把力气花在后训练与上下文上**。\n\n> 延伸阅读（公开仓库，已核对）：`karpathy/nanoGPT`（MIT）、`karpathy/llm.c`（MIT，纯 C/CUDA）、`karpathy/minGPT`（MIT）、`mlabonne/llm-course`（GitHub 上的开源大模型教程，章节式可跟做）。',
    120),
  (50, E'practice', E'## 本章目标\n\n掌握后训练三件套，并**产出一份可交付的微调方案**（数据集 + 训练脚本 + 评测对比表）。\n\n![图：后训练三件套](assets/images/llm-06_后训练三件套.png)\n\n## 核心内容\n\n### 5.1 SFT：教它「该怎么答」\n\n数据形态是「指令 → 回答」对。**质量比数量重要**：一千条口径统一的样例，通常胜过一万条来源混杂的样例。\n\n### 5.2 LoRA：低成本改大模型\n\n冻结原权重，只训练低秩增量矩阵（通常 rank 8~64）。显存与产物大小都小，**同一个底座可以挂多个业务适配器**，按业务切换。\n\n```python\nfrom peft import LoraConfig, get_peft_model\ncfg = LoraConfig(r=16, lora_alpha=32, target_modules=["q_proj", "v_proj"], task_type="CAUSAL_LM")\nmodel = get_peft_model(model, cfg)\n```\n\n### 5.3 偏好对齐：教它「哪种更好」\n\n用成对偏好数据（回答 A 优于 B）直接优化偏好差，不单设奖励模型。效果更稳，但更吃数据质量。\n\n### 5.4 顺序别搞反\n\n**底座 → SFT（格式与业务口径）→ 偏好对齐（好答案的样子）→ 回归评测**，每一步都要有评测集兜底。\n\n## 操作过程 · 交付物清单\n\n1. 数据集：至少 200 条业务问答对，含 5% 拒答样本\n2. 训练脚本：能一条命令复现（数据集路径、参数、种子都写死）\n3. 评测对比表：微调前 / 微调后，业务集准确率 + 成本 + 延迟三列\n4. **回滚方案**：基座版本号 + 适配器版本号，成对记录\n\n## 本章小结\n\n**先选底座，再教格式，最后调偏好；每一步都要能回答「变好了多少」。**\n\n> 延伸阅读（公开仓库，已核对）：`huggingface/peft`（Apache-2.0，LoRA / QLoRA 官方实现）、`huggingface/trl`（Apache-2.0，SFT / DPO / PPO 训练脚本）、`hiyouga/LLaMA-Factory`（Apache-2.0，中文一站式微调 CLI，100+ 模型）、`modelscope/ms-swift`（Apache-2.0，魔搭微调 / 部署 / 评测全流程）、`meta-pytorch/torchtune`（BSD-3-Clause，PyTorch 官方后训练库）。',
    120),
  (60, E'doc', E'## 本章目标\n\n建立**开源模型生态地图**：有哪些可用的中文开源模型、它们的仓库在哪、用什么框架训与跑、以及一条按目标分好的自学路线。\n\n![图：开源模型生态全景](assets/images/llm-10_开源模型生态全景.png)\n\n## 核心内容\n\n### 6.1 中文开源模型（仓库已核对，许可见括号）\n\n| 项目 | 仓库 | 许可 | 特点 |\n|---|---|---|---|\n| Qwen3 | https://github.com/QwenLM/Qwen3 | 见仓库 | 阿里通义，中英双语强，尺寸齐全 |\n| Qwen-Agent | https://github.com/QwenLM/Qwen-Agent | Apache-2.0 | Agent 与工具调用样例 |\n| DeepSeek-V3 | https://github.com/deepseek-ai/DeepSeek-V3 | MIT | 开源权重 + 完整训练与推理说明 |\n| GLM-4 | https://github.com/THUDM/GLM-4 | Apache-2.0 | 多语言多模态 |\n| MiniCPM | https://github.com/OpenBMB/MiniCPM | Apache-2.0 | 端侧小模型 |\n| InternLM | https://github.com/InternLM/InternLM | Apache-2.0 | 书生 · 上海 AI Lab |\n| Yi | https://github.com/01-ai/Yi | Apache-2.0 | 从零训练的多语言模型 |\n\n**选型只看三件事**：中英能力与你业务语言的匹配度、许可是否允许你的商用方式、尺寸是否装得进你的显存。\n\n### 6.2 训练与推理框架\n\n| 用途 | 仓库 | 许可 |\n|---|---|---|\n| 模型定义全家桶 | https://github.com/huggingface/transformers | Apache-2.0 |\n| 高效微调 | https://github.com/huggingface/peft | Apache-2.0 |\n| 高吞吐推理 | https://github.com/vllm-project/vllm | Apache-2.0 |\n| 端侧 / CPU 推理 | https://github.com/ggerganov/llama.cpp | MIT |\n| 苹果芯片推理 | https://github.com/ml-explore/mlx | MIT |\n| 评测 | https://github.com/EleutherAI/lm-evaluation-harness | MIT |\n\n### 6.3 中文公开教程（GitHub / Gitee 国内可访问）

**GitHub（主仓）**：

- 《Happy-LLM》从零构建大模型：https://github.com/datawhalechina/happy-llm （CC BY-NC-SA 4.0，**不可商用**）
- 《大模型基础 so-large-lm》：https://github.com/datawhalechina/so-large-lm
- 《开源大模型食用指南 self-llm》：https://github.com/datawhalechina/self-llm （Apache-2.0，国内模型微调 + 部署实操）
- 《llm-universe》大模型应用开发：https://github.com/datawhalechina/llm-universe （Notebook 可直接当实验课）
- 《动手学深度学习》中文版：https://github.com/d2l-ai/d2l-zh （Apache-2.0）
- llm-course（章节式可跟做）：https://github.com/mlabonne/llm-course

**Gitee 镜像与国产官方仓（境内直连）**：

- vLLM 镜像：https://gitee.com/mirrors/vllm （Apache-2.0）
- LangChain 镜像：https://gitee.com/mirrors/LangChain （MIT）
- LlamaIndex 镜像：https://gitee.com/mirrors/LlamaIndex （MIT）
- DeepSeek-V3 官方仓：https://gitee.com/deepseek-ai/DeepSeek-V3 （MIT）
- RAGFlow 官方仓：https://gitee.com/infiniflow/ragflow （Apache-2.0）
- 文心 ERNIE 官方仓：https://gitee.com/paddlepaddle/ERNIE （Apache-2.0）
- 昇腾 ModelZoo：https://gitee.com/ascend/modelzoo （Apache-2.0）
- 其他镜像：https://gitee.com/mirrors/peft 、 https://gitee.com/mirrors/DeepSeek-V3 、 https://gitee.com/mirrors/GLM-4 、 https://gitee.com/mirrors/MiniCPM 、 https://gitee.com/mirrors/flash-attention

> ⚠️ 上面这批链接在 **2027-01-02 逐条拉取核验过状态码**（GitHub 仓库页 200；
> Gitee 页面对普通 HTTP 客户端返回 405 反爬页，是用无头浏览器渲染核验的）。
> 开源项目迭代很快，动手前再看一眼仓库首页的 LICENSE 与最新 release。

### 6.4 官方文档与模型卡（国内访问用镜像）

- Hugging Face LLM 课程中文版：https://huggingface.co/learn/llm-course/zh-CN/chapter1/1
  （境内直连超时，走镜像 https://hf-mirror.com/learn/llm-course/zh-CN/chapter1/1 ）
- Transformers / Tokenizers / PEFT / TRL 文档：https://huggingface.co/docs/transformers/index
- ModelScope 国内模型仓（免梯子）：https://modelscope.cn/models/Qwen/Qwen3-8B 、 https://modelscope.cn/models/deepseek-ai/DeepSeek-R1
- 图解注意力：https://jalammar.github.io/illustrated-transformer/

### 6.5 经典论文（arXiv 原文页，已核对编号）

| 主题 | 论文 | 编号 |
|---|---|---|
| Transformer 起点 | Attention Is All You Need | 1706.03762 |
| 少样本提示 | Language Models are Few-Shot Learners | 2005.14165 |
| 参数与数据配比 | Training Compute-Optimal LMs（Chinchilla） | 2203.15556 |
| 低秩适配 | LoRA | 2106.09685 |
| 偏好对齐 | Direct Preference Optimization | 2305.18290 |
| 高效注意力 | FlashAttention-2 | 2307.08691 |
| 国产 MoE | DeepSeek-V3 Technical Report | 2412.19437 |
| 推理模型 RL | DeepSeek-R1 | 2501.12948 |
| 通义新一代 | Qwen3 Technical Report | 2505.09388 |

## 操作过程 · 选型三步\n\n1. 拿 50 条真实业务问题，跑 3 个候选模型（用 API 或本地各来一次）\n2. 打分表：准确性 / 中文流畅度 / 格式遵循 / 单次成本 / P95 延迟\n3. **结论写进选型文档**，附模型版本号与测试日期 —— 半年后还能复现\n\n## 本章小结\n\n**公开仓库就是最好的教材** —— 模型卡 + 推理脚本 + 评测脚本，三件套看完强过一半教程。\n\n> 提示：仓库与许可会变，动手前先看一次仓库主页的许可证与最新 release。',
    120),
  (70, E'practice', E'## 本章目标\n\n把模型跑起来并算清账：**显存够不够、并发上不上、成本降不降**。\n\n![图：推理部署栈](assets/images/llm-07_推理部署栈.png)\n\n## 核心内容\n\n### 7.1 分层栈\n\n应用层（你的代码 / 检索 / 提示词）→ 服务层（OpenAI 兼容接口 / 并发 / 限流 / 缓存）→ 推理引擎（vLLM / llama.cpp）→ 运行时（GPU / CPU / 边缘设备）。\n\n**排障顺序要从上往下**：先看应用层请求体，再看服务层日志，最后才怀疑引擎。\n\n### 7.2 四个省显存开关\n\n1. **量化**：权重压到 8bit / 4bit，显存降一半以上，精度小掉\n2. **KV Cache**：缓存历史 token 的 K/V，重复生成省算力（长对话必开）\n3. **批处理**：多请求并行，吞吐上去、延迟略增\n4. **分页管理**：显存不够时的最后一根稻草，按需换入换出\n\n### 7.3 引擎怎么选\n\n| 场景 | 选择 | 理由 |\n|---|---|---|\n| 高并发 API 服务 | vLLM（Apache-2.0） | PagedAttention + 连续批处理 |\n| CPU / 边缘 / 单机 | llama.cpp（MIT） | 量化生态最全 |\n| 苹果芯片 | MLX（MIT） | 与 Metal 协同 |\n| 纯 API 调用 | 不自建 | 没有规模效应就别运维 |\n\n## 操作过程 · 部署验收四测\n\n1. **显存**：常驻占用 + 峰值占用，写进部署文档\n2. **吞吐**：并发 1 / 4 / 16 下的 tokens/s\n3. **延迟**：P50 / P95 首 token 延迟\n4. **成本**：单次请求的算力成本换算到业务口径\n\n## 本章小结\n\n**「模型太大跑不动」十有八九是配置问题** —— 先调量化与批处理，再谈换模型。\n\n> 延伸阅读（公开仓库，已核对）：`vllm-project/vllm`（Apache-2.0）、`ggerganov/llama.cpp`（MIT）、`ml-explore/mlx`（MIT）、`Dao-AILab/flash-attention`（BSD-3-Clause）、`ggml-org/ggml`（MIT，张量库手写实现）、`InternLM/lmdeploy`（Apache-2.0，国产推理引擎）、`BerriAI/litellm`（统一多模型网关）。',
    120),
  (80, E'practice', E'## 本章目标\n\n把「模型答得不好」拆成可归因的问题，并**搭出一条能量化的 RAG 链路**。\n\n![图：上下文工程与 RAG](assets/images/llm-08_上下文工程与RAG.png)\n\n## 核心内容\n\n### 8.1 上下文是有限预算\n\n一次调用的窗口要同时装下：系统提示 + 工具定义 + 历史对话 + 检索片段 + 输出预留。**留白不是浪费** —— 输出也要占位置。\n\n### 8.2 RAG 五步链路\n\n切分 → 向量化 → 召回 → 重排 → 拼装。\n\n| 步骤 | 常见错法 | 正确做法 |\n|---|---|---|\n| 切分 | 按字数硬切 | 按 token 与语义边界切 |\n| 召回 | 只用向量检索 | 向量 + 关键词混合 |\n| 重排 | 省略 | 用 rerank 模型把最相关的顶上来 |\n| 拼装 | 平铺堆片段 | 带出处、按相关度排序 |\n\n### 8.3 三个坑\n\n1. **检索到了但塞不进上下文** —— 先砍历史，再砍 chunk\n2. **答案没有出处 → 模型开始编** —— 强制引用原文片段，给不出就拒答\n3. **只用向量检索** —— 专有名词、编号类查询必须混关键词\n\n## 操作过程 · 三个必须量的数\n\n1. **召回命中率**：正确片段是否出现在 top-k 里\n2. **上下文占比**：检索片段占窗口的比例（超过 60% 就要砍）\n3. **引用率**：答案带出处的比例\n\n没有这三个数，不要谈优化 —— 优化就是玄学。\n\n## 本章小结\n\n**RAG 的质量在检索侧，不在生成侧。** 召回不准，模型再强也是带礼貌地编。\n\n> 延伸阅读（公开仓库，已核对）：`langchain-ai/langchain`（MIT）、`run-llama/llama_index`（MIT）、`langchain-ai/langgraph`（MIT，有状态 Agent 编排）、`infiniflow/ragflow`（Apache-2.0，国产 RAG 引擎：解析→检索→引用）、`chatchat-space/Langchain-Chatchat`（Apache-2.0，中文 RAG 对照项目）—— 读它们的 RAG 检索器实现，比读文档快。',
    120),
  (90, E'doc', E'## 本章目标\n\n建立「**变好了要能被证明**」的评测习惯，并用四维评测与三条安全红线守住上线。\n\n![图：评测与安全](assets/images/llm-09_评测与安全.png)\n\n## 核心内容\n\n### 9.1 四维评测\n\n| 维度 | 测什么 | 数据来源 |\n|---|---|---|\n| 能力 | 通用任务 + 领域任务 | 公开基准 + 自建集 |\n| 业务 | 口径对齐、答案可验收 | 自己出题 |\n| 安全 | 越狱 / 敏感 / 注入 | 公开基准 + 红队用例 |\n| 成本 | token / 延迟 / 单次成本 | 压测 |\n\n**业务维度最重要，公开基准最不可信** —— 榜单分数与你的业务效果常常无关。\n\n### 9.2 三类风险与对策\n\n- **幻觉**（编造事实）→ 强制引用 + 拒答策略 + 人工复核点\n- **越狱**（绕过限制）→ 输入输出双向过滤 + 审计日志\n- **注入**（文档里藏指令）→ 检索内容与指令分层隔离，检索到的文本永远是数据不是命令\n\n### 9.3 评测怎么做才不自欺\n\n1. 评测集在动手改之前就建好（否则「变好了」只是感觉）\n2. 每题带**验收标准**（正则 / 关键词 / 判分模型 / 人工），不能只靠「看起来对」\n3. 每次改动都跑全量，记录到版本对照表\n\n## 操作过程 · 上线前必须回答的五个问题\n\n1. 出错了谁来兜底？\n2. 成本封顶了吗？\n3. 数据出去了吗？\n4. 换个模型还能用吗？（提示词与评测集是否可迁移）\n5. 出问题时能回滚吗？\n\n## 本章小结\n\n**给业务方的承诺要落到可测的数字上：准确率 / 单次成本 / P95 延迟。** 三个数都没有，就不要承诺「更智能」。\n\n> 延伸阅读（公开仓库，已核对）：`EleutherAI/lm-evaluation-harness`（MIT，公开基准评测框架）、`openai/evals`（MIT，官方评测框架）、`openai/openai-cookbook`（MIT，官方用法示例）、`microsoft/generative-ai-for-beginners`（MIT，21 课成体系教程，**仓库含官方中文翻译**）。',
    120)
)
INSERT INTO course_lesson_contents
  (lesson_id, content_type, content_body, content_json, attachments, estimated_minutes, allow_download)
SELECT l.id, v.ct, v.body, '{}'::jsonb, '[]'::jsonb, v.mins, TRUE
  FROM course_lessons l
  JOIN courses c ON c.id = l.course_id
  JOIN vb v ON v.so = l.sort_order
 WHERE c.slug = 'llm-fundamentals'
   AND l.sort_order BETWEEN 10 AND 90
ON CONFLICT (lesson_id) DO UPDATE SET
  content_type=EXCLUDED.content_type,
  content_body=EXCLUDED.content_body,
  estimated_minutes=EXCLUDED.estimated_minutes,
  updated_at=NOW();

-- ---------- 4. 标签（市场多维筛选） ----------
INSERT INTO course_tags (course_id, tag, sort_order)
SELECT c.id, v.tag, v.so
  FROM courses c
  CROSS JOIN (VALUES
    ('大语言模型', 10), ('LLM', 20), ('Transformer', 30), ('微调', 40),
    ('RAG', 50), ('模型部署', 60), ('评测', 70), ('开源模型', 80)
  ) AS v(tag, so)
 WHERE c.slug = 'llm-fundamentals'
ON CONFLICT (course_id, tag) DO UPDATE SET sort_order = EXCLUDED.sort_order;

-- ---------- 5. 统计（种子展示值；真实累加由应用层维护） ----------
INSERT INTO course_stats (course_id, views, sales, enrollments, rating, rating_count)
SELECT c.id, 0, 0, 0, 4.8, 0
  FROM courses c WHERE c.slug = 'llm-fundamentals'
ON CONFLICT (course_id) DO UPDATE SET
  views = GREATEST(course_stats.views, EXCLUDED.views),
  rating = EXCLUDED.rating;

-- ---------- 6. 课程媒体位 ----------
INSERT INTO course_media (course_id, media_type, title, image_url, caption, sort_order, is_primary)
SELECT c.id, 'cover', c.title || ' · 课程介绍',
       'assets/images/courses/llm.jpg',
       '从下一个词的概率到能上生产的 RAG · 9 章 + 10 张自绘图',
       10, TRUE
  FROM courses c WHERE c.slug = 'llm-fundamentals'
ON CONFLICT (course_id, media_type) WHERE is_primary = TRUE
DO UPDATE SET image_url = EXCLUDED.image_url, caption = EXCLUDED.caption, updated_at = NOW();

INSERT INTO course_media (course_id, media_type, title, caption, sort_order, is_primary)
SELECT c.id, 'intro_video', '大语言模型专题 · 课程介绍',
       '9 章学习路线 + 公开仓库清单 + 4 个动手交付物',
       20, TRUE
  FROM courses c WHERE c.slug = 'llm-fundamentals'
ON CONFLICT (course_id, media_type) WHERE is_primary = TRUE
DO UPDATE SET title = EXCLUDED.title, caption = EXCLUDED.caption, updated_at = NOW();

-- ---------- 7. 回填课时数 ----------
UPDATE courses c
   SET lessons_count = (
         SELECT COUNT(*)::int FROM course_lessons l
          WHERE l.course_id = c.id AND l.is_published = TRUE
       ), updated_at = NOW()
 WHERE c.slug = 'llm-fundamentals';

-- ---------- 8. 课时配图（图文并茂） ----------
WITH vb(so, img, cap, anchor, ord) AS (VALUES
    (10, 'assets/images/llm-01_语言模型在算什么.png',        '语言模型在算什么：从计数到自注意力的四个时代', '语言模型', 10),
    (20, 'assets/images/llm-02_Tokenizer与成本.png',      'Tokenizer 流程与三笔要算的账',                '分词与成本', 10),
    (30, 'assets/images/llm-03_Transformer解剖图.png',    'Transformer 一层的自绘解剖图',                 '架构解剖', 10),
    (30, 'assets/images/llm-04_注意力三步走.png',          '注意力 Q·K·V 三步走与手算示例',                '注意力', 20),
    (40, 'assets/images/llm-05_预训练与缩放定律.png',           '预训练流程、规模三角与 Chinchilla 修正',       '预训练', 10),
    (50, 'assets/images/llm-06_后训练三件套.png',          'SFT / LoRA / 偏好对齐三件套与推荐顺序',        '后训练', 10),
    (60, 'assets/images/llm-10_开源模型生态全景.png',      '模型底座 / 框架 / 中文教程三条线',             '开源生态', 10),
    (70, 'assets/images/llm-07_推理部署栈.png',            '推理分层栈与四个省显存开关',                  '推理部署', 10),
    (80, 'assets/images/llm-08_上下文工程与RAG.png',       '上下文预算与 RAG 五步链路',                    '上下文工程', 10),
    (90, 'assets/images/llm-09_评测与安全.png',            '四维评测、三类风险与上线前检查单',            '评测安全', 10)
)
INSERT INTO course_lesson_media (lesson_id, image_url, caption, anchor, sort_order)
SELECT l.id, v.img, v.cap, v.anchor, v.ord
  FROM course_lessons l
  JOIN courses c ON c.id = l.course_id
  JOIN vb v ON v.so = l.sort_order
 WHERE c.slug = 'llm-fundamentals'
ON CONFLICT (lesson_id, image_url) DO UPDATE SET
  caption = EXCLUDED.caption, anchor = EXCLUDED.anchor, sort_order = EXCLUDED.sort_order;
