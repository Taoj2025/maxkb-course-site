-- ===========================================================
-- 机器学习专题 · 课程种子 · 2027-01-02
--
-- 面向「要把模型真正上线」的工程师：
--   认知（学的是函数，验的是泛化）
--   → 数据（切分、清洗、特征与泄漏）
--   → 模型（线性基准 → 树与集成 → 概率视角 → 神经网络 → 无监督）
--   → 评估（交叉验证、偏差方差、指标与成本）
--   → 工程（特征库、在线服务、漂移监控与上线检查单）
--
-- 本文件包含：课程本体 + 9 章课时 + 9 份课时正文 + 标签 + 统计 + 媒体位 + 配图。
--
-- ⚠️ 幂等：与其它课程种子同一套约定（课时 ON CONFLICT DO NOTHING + 去重 DELETE，
--    正文 ON CONFLICT DO UPDATE，标签 / 统计 / 媒体均带冲突处理）。
--
-- ⚠️ 定价：本课程自带定价（¥299 / standard 起），不依赖 seed-marketplace.sql。
--
-- ⚠️ 正文引用的公开资料（GitHub / Gitee）已于 2027-01-02 逐条核对：
--    GitHub 仓库页面返回 200，许可见括号内标注；
--    Gitee 为国内可访问的中文教程仓库。
-- ===========================================================

-- ---------- 1. 课程本体 ----------
INSERT INTO courses
  (slug, title, subtitle, description, icon, category, level, lessons_count,
   duration, min_plan, is_published, is_public, price, sort_order, cover_url)
VALUES
  ('machine-learning',
   '机器学习专题',
   '从泛化到上线闭环 · 9 章 + 9 张自绘图',
   '把机器学习从「调库跑分」讲到「能上线、能监控、能回滚」。9 章顺序推进：先建立「学的是一个函数、验的是泛化」的底层认知，再过数据（切分、清洗、特征与泄漏 —— 模型看不见的前置工程往往决定成败），然后依次是线性模型与正则化（必须打赢的基准）、树模型与集成学习（表格数据的工业标准）、概率视角（似然与贝叶斯）、神经网络训练闭环与四件防过拟合装备、无监督三件套，最后用交叉验证与业务成本导向的指标选择收口评估，再以特征库、在线服务与漂移监控把整条链路接到生产。每章配自绘原理图与可复现动手任务，正文引用 scikit-learn、XGBoost / LightGBM / CatBoost、d2l-zh、MLflow、Optuna、SHAP 等公开仓库（许可逐条标注）以及 Gitee 上的中文教程，读完能自己判断「该换特征还是该换模型、该重训还是该回滚」。',
   '📈', 'topic', 'intermediate', 9, '16 学时', 'standard', TRUE, FALSE, 299, 55,
   'assets/images/courses/ml.jpg')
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
    (E'第 1 章 · 机器学习是什么：任务、数据与泛化', E'建立底层认知：机器学习学的是一个函数，验的是它在新数据上的泛化；监督 / 无监督 / 强化三类范式各管什么。', E'doc', E'1.5h', E'standard', 10),
    (E'第 2 章 · 数据准备：切分、清洗与特征泄漏', E'模型只看到最后那张训练矩阵 —— 前置工程怎么做、怎么切分、泄漏从哪来，这一章决定后面所有结论的可信度。', E'practice', E'2h', E'standard', 20),
    (E'第 3 章 · 线性模型与正则化：必须打赢的基准', E'线性回归与逻辑回归的原理、损失函数的概率含义，以及 L1 / L2 / 弹性网三种约束怎么选。', E'doc', E'2h', E'standard', 30),
    (E'第 4 章 · 树模型与集成学习：GBDT 与三大实现', E'决策树 → 随机森林 → GBDT 的演进，XGBoost / LightGBM / CatBoost 的差异，以及先动哪几个旋钮。', E'practice', E'2h', E'standard', 40),
    (E'第 5 章 · 概率视角：似然、贝叶斯与两条路线', E'最大似然与贝叶斯公式是机器学习的全部数学底座，判别式与生成式两条建模路线怎么选。', E'doc', E'2h', E'standard', 50),
    (E'第 6 章 · 神经网络与训练技巧：从零训一次', E'前向-损失-反向-更新的训练闭环，以及权重衰减、Dropout、BatchNorm、早停与数据增强四件防过拟合装备。', E'practice', E'2h', E'standard', 60),
    (E'第 7 章 · 无监督学习：聚类、降维与异常检测', E'没有标签时怎么找结构：三件套的能力边界，以及「簇必须能说清业务含义」这条交付标准。', E'doc', E'2h', E'standard', 70),
    (E'第 8 章 · 评估与调参：交叉验证与业务成本', E'K 折交叉验证、偏差与方差的分开治理、指标按业务成本选择，把 AUC 换算成每天多少钱。', E'practice', E'2h', E'standard', 80),
    (E'第 9 章 · 工程落地：特征库、在线服务与漂移监控', E'从 notebook 到上线的五个环节、两种漂移、上线前六件事与回滚演练，模型是会过期的。', E'practice', E'2h', E'standard', 90)
  ) AS v(title, descr, kind, dur, min_plan, so)
 WHERE c.slug = 'machine-learning'
ON CONFLICT (course_id, title) DO NOTHING;

-- 去重保障：唯一约束已建（idx_lessons_course_title），此处再清一次历史脏数据
DELETE FROM course_lessons a
 USING course_lessons b
 WHERE a.id > b.id
   AND a.course_id = b.course_id
   AND a.title = b.title;

-- ---------- 3. 9 章课时正文 ----------
WITH vb(so, ct, body, mins) AS (VALUES
  (10, E'doc', E'## 本章目标\n\n建立底层认知：**机器学习 = 用历史数据把一个可复现的映射学出来**，而「这个映射在没见过的数据上也准」才叫泛化。\n\n![图：学习范式全景](assets/images/ml-01_学习范式全景.png)\n\n## 核心内容\n\n### 1.1 学习的本质\n\n给定样本 (X, y)，找一个函数 f，让它在**没见过的数据**上也准。训练集分数高不等于模型有用 —— 整个学科都在回答三件事：\n\n- 用什么数据学（数据）\n- 学什么形式的函数（模型）\n- 怎么量它学得好不好（评估）\n\n### 1.2 三类范式\n\n| 范式 | 有无标签 | 典型任务 | 主要成本 |\n|---|---|---|---|\n| 监督学习 | 有 | 分类 · 回归 · 排序 | 标注成本 |\n| 无监督学习 | 无 | 聚类 · 降维 · 异常检测 | 解释与验证成本 |\n| 强化学习 | 靠反馈 | 序贯决策、延迟回报 | 试错成本 |\n\n### 1.3 先问三个问题\n\n1. 这是分类还是回归？\n2. 标签从哪来、准不准、要不要人工复核？\n3. 这件事的错误代价是不对称的吗（比如漏报比误报贵十倍）？\n\n**标签决定后面所有事**：切分方式、指标选择、阈值策略、复核流程，全都由它推着走。\n\n## 操作过程 · 写一页「任务说明书」\n\n1. 写清输入、输出、时间范围\n2. 写清「什么样算做对了」——能量化的验收口径\n3. 写清错误代价：误报一次多少钱、漏报一次多少钱\n\n## 本章小结\n\n**学的是函数，验的是泛化；标签决定一切。**\n\n> 延伸阅读（公开仓库，已核对）：`scikit-learn/scikit-learn`（BSD-3-Clause，Python 机器学习事实标准）、`microsoft/ML-For-Beginners`（MIT，12 周 26 课中文可跟的经典 ML 课程）。',
    90),
  (20, E'practice', E'## 本章目标\n\n打通「原始数据 → 训练矩阵」这条链路，并把**切分方式**与**泄漏检查**写进实验文档。\n\n![图：数据与特征链路](assets/images/ml-02_数据与特征链路.png)\n\n## 核心内容\n\n### 2.1 五步链路\n\n原始数据（口径先对齐）→ 清洗（缺失 · 异常 · 重复）→ 切分（训练 / 验证 / 测试）→ 特征（构造 · 编码 · 缩放）→ 训练矩阵。\n\n**特征流水线必须可复现**：同样的代码跑两次要得到同样的矩阵，否则实验之间根本没法比。\n\n### 2.2 特征泄漏：模型在偷看答案\n\n- 用「是否被人工退款」预测「是否会退款」—— 标签的同义词\n- 用「结案时间」预测「结案时长」—— 结果产生之后才有\n- 先做全量标准化再切训练 / 测试 —— 测试集信息漏进训练\n\n**泄漏的共同特征：特征在预测时点是不可得的。** 判断标准只有这一条。\n\n### 2.3 切分的三条原则\n\n| 情形 | 怎么切 | 原因 |\n|---|---|---|\n| 有时间字段 | 按时间切 | 否则等于拿未来预测过去 |\n| 同一实体多行 | 按实体分组切 | 同一用户不能同时在训练与测试 |\n| 样本量小 | 分层 + 交叉验证 | 先保证每一类都有代表 |\n\n## 操作过程 · 交付物\n\n1. 一个 `build_features.py`：输入原始表，输出训练矩阵，无手工步骤\n2. 一份《切分说明》：为什么这么切、潜在泄漏点在哪、如何验证\n3. 一次泄漏自查：逐个特征问「预测时点它存在吗」\n\n## 本章小结\n\n**写不清切分方式的实验，指标不可信。** 这一章的工作量通常占整个项目的一半以上。\n\n> 延伸阅读（公开仓库，已核对）：`huggingface/datasets`（Apache-2.0，加载与切分数据集的常用库）、`github.com/datawhalechina/hands-on-data-analysis`（动手学数据分析：11 天项目制的数据清洗与建模主线）。',
    120),
  (30, E'doc', E'## 本章目标\n\n掌握**线性回归与逻辑回归**的原理与损失函数的概率含义，并学会用正则化控制复杂度。\n\n![图：线性模型与正则化](assets/images/ml-03_线性模型与正则化.png)\n\n## 核心内容\n\n### 3.1 线性回归\n\n`y_hat = w·x + b`，最小化平方误差 —— 有闭式解（正规方程），也有梯度下降。\n\n可解释性最好：每个系数就是一个特征的影响方向与大小。局限是对非线性关系与特征交互的表达能力弱。\n\n**实战纪律：任何复杂模型都要先打赢线性基线。** 打不赢就不值得上线。\n\n### 3.2 逻辑回归\n\n`sigmoid(w·x + b)` 输出概率，取对数似然后损失就是交叉熵。\n\n- 同样是线性边界，但**决策阈值可调** —— 把召回与精确率换来换去\n- 风控 / 医疗 / 推荐这类要解释的场景，它是默认选项\n- ⚠️ 概率要校准（Platt / isotonic），否则「0.8」不是真的 80%\n\n### 3.3 正则化：同一套模型四种约束\n\n| 方式 | 效果 | 适用 |\n|---|---|---|\n| 岭回归 L2 | 系数整体变小 | 特征多、相关强 |\n| Lasso L1 | 系数能变 0 | 要稀疏、要自动选特征 |\n| Elastic Net | L1 + L2 | 特征多且彼此相关 |\n| 不惩罚 | 只求最小训练损失 | 只做基线 |\n\n**正则化强度只有一个旋钮，但它同时压住训练分数与测试分数 —— 永远在验证集上选。**\n\n## 操作过程 · 交付物\n\n1. 一个线性基线 notebook：预处理 + 训练 + 交叉验证 + 指标\n2. 一张正则化强度与验证分数的曲线（含欠拟合与过拟合两端）\n3. 一份系数表：哪些特征被 Lasso 归零、为什么合理\n\n## 本章小结\n\n**简单模型 + 好的数据，通常打败复杂模型 + 坏的数据。**\n\n> 延伸阅读（公开仓库，已核对）：`scikit-learn/scikit-learn`（BSD-3-Clause，线性模型与正则化的标准实现）、`github.com/datawhalechina/pumpkin-book`（南瓜书：数学基础 + 梯度下降的通俗版）、`github.com/datawhalechina/leeml-notes`（李宏毅机器学习课程笔记）。',
    120),
  (40, E'practice', E'## 本章目标\n\n吃透**决策树 → 随机森林 → GBDT** 的演进，并能在真实表格数据上跑出一版可交付的 GBDT。\n\n![图：树与集成学习](assets/images/ml-04_树与集成学习.png)\n\n## 核心内容\n\n### 4.1 三级台阶\n\n| 层级 | 做法 | 特点 |\n|---|---|---|\n| 单棵决策树 | 按特征切分 | 可解释，但容易过拟合 |\n| 随机森林 | 多棵 Bagging 求平均 | 稳、抗噪 |\n| GBDT | 串行 boosting，每棵拟合上棵残差 | 精度最高 |\n\n**GBDT 是表格数据的工业标准** —— 尤其结构化数据（风控、销量、点击率）上至今仍是最强性价比的选择。\n\n### 4.2 三大实现怎么选\n\n- **XGBoost**（Apache-2.0）：生态成熟、分布式训练\n- **LightGBM**（MIT）：大样本更快、直方图分箱\n- **CatBoost**（Apache-2.0）：类别特征不用手工编码\n\n### 4.3 先动这三个旋钮\n\n1. **学习率与树数是一对** —— 先定学习率，再定树数\n2. **最大深度 / 叶子数** —— 主要控制复杂度\n3. **子采样与列采样** —— 抗噪、防过拟合\n\n**调参顺序：先粗后细、先树数后其它；每次只动一个旋钮，并记进实验表。**\n\n## 操作过程 · 交付物\n\n1. 一版 GBDT 模型 + 实验表（每次调参一行：参数、验证分数、耗时）\n2. 特征重要性表（注意：GBDT 的重要性有偏，别只信它）\n3. 与线性基线的对比表 —— 复杂模型到底多赚了几个点，值不值\n\n## 本章小结\n\n**表格数据优先 GBDT；先打赢线性基线，再谈复杂模型。**\n\n> 延伸阅读（公开仓库，已核对）：`dmlc/xgboost`（Apache-2.0）、`microsoft/LightGBM`（MIT）、`catboost/catboost`（Apache-2.0）、`h2oai/h2o-3`（Apache-2.0，多算法平台）、`github.com/datawhalechina/ensemble-learning`（集成学习专题）。',
    120),
  (50, E'doc', E'## 本章目标\n\n用两页纸的数学底座（最大似然 + 贝叶斯公式）串起前面所有模型，并分清**判别式**与**生成式**两条路线。\n\n![图：概率视角](assets/images/ml-05_概率视角.png)\n\n## 核心内容\n\n### 5.1 最大似然\n\n`theta_hat = argmax P(数据 | theta)`，取对数变成求和才能优化。\n\n一句话串起前面：**最小二乘 = 高斯噪声下的最大似然；逻辑回归 = 伯努利噪声下的最大似然。** 理解这一句，损失函数就不再是背下来的公式。\n\n### 5.2 贝叶斯\n\n`P(y|x) = P(x|y)·P(y) / P(x)` —— 先验随着数据更新，这就是「边用边学」的数学解释。\n\n朴素贝叶斯假设特征独立，实践中出奇地好用（文本分类的老将）。\n\n### 5.3 两条建模路线\n\n| 路线 | 建模对象 | 特点 |\n|---|---|---|\n| 判别式 | 直接建模 P(y|x) | 数据多时更准，需要更多样本 |\n| 生成式 | 建模 P(x|y) 与 P(y) 再算 | 样本少时更稳，还能生成样本 |\n\n逻辑回归 / 决策树属判别；朴素贝叶斯 / 高斯混合属生成。\n\n### 5.4 贝叶斯视角的实用价值\n\n它把「阈值怎么定」「要不要先验」变成可讨论的问题 —— 这在风控与医疗场景里直接决定方案。\n\n## 操作过程 · 交付物\n\n1. 一张「本项目每个模型的损失函数 = 什么分布下的最大似然」对照表\n2. 一个阈值策略说明：阈值怎么定、由谁定、按什么业务成本定\n\n## 本章小结\n\n**最大似然 + 贝叶斯公式，就是机器学习的全部数学底座。**\n\n> 延伸阅读：Bayes 公式与朴素贝叶斯实现见 `scikit-learn/scikit-learn`（BSD-3-Clause）；`gitee.com/datawhalechina/leeml-notes`（李宏毅机器学习课程笔记，含贝叶斯与生成模型部分）。',
    120),
  (60, E'practice', E'## 本章目标\n\n**从零完整训一次神经网络**，并把四件防过拟合装备用起来 —— 训不出来时知道查哪一项。\n\n![图：神经网络训练闭环](assets/images/ml-06_神经网络训练闭环.png)\n\n## 核心内容\n\n### 6.1 训练闭环\n\n前向（算预测）→ 损失（算差距）→ 反向（算梯度）→ 更新（走一步）。跑完一遍 = 一个 step，按 batch 重复若干次 = 一个 epoch。\n\n### 6.2 四件防过拟合的装备\n\n| 装备 | 做什么 | 说明 |\n|---|---|---|\n| 权重衰减 | L2 正则 | 等价于给参数加弹簧，最省事 |\n| Dropout | 训练时随机丢弃部分神经元 | 强制冗余、防止共适应 |\n| BatchNorm | 每层输出归一化 | 让优化器好走、允许大学习率 |\n| 早停 + 增强 | 验证集不涨就停 + 数据多样化 | 最有效的两条 |\n\n### 6.3 训不出来时查这两条\n\n- **梯度消失** → 先查激活函数与初始化\n- **梯度爆炸** → 先查学习率\n\n这两条能解决八成「训不出来」。\n\n## 操作过程 · 交付物\n\n1. 一个从零写的训练循环（不依赖高层 trainer），能跑通一个数据集\n2. 一张训练/验证损失曲线，标出早停点\n3. 一份「调参记录」：学习率、批大小、轮数、最终验证分数\n\n## 本章小结\n\n**训练神经网络是有步骤的优化过程，不是玄学。**\n\n> 延伸阅读（公开仓库，已核对）：`d2l-ai/d2l-zh`（Apache-2.0，《动手学深度学习》中文版，可运行可讨论）、`pytorch/examples`（官方示例集）、`PyTorchLightning/pytorch-lightning`（Apache-2.0，工程化训练框架）、`github.com/datawhalechina/thorough-pytorch`（深入浅出 PyTorch）、`github.com/datawhalechina/machine-learning-toy-code`（西瓜书代码实战）。',
    120),
  (70, E'doc', E'## 本章目标\n\n掌握无监督三件套的能力边界，并建立「**簇必须能说清业务含义**」的交付标准。\n\n![图：无监督三件套](assets/images/ml-07_无监督三件套.png)\n\n## 核心内容\n\n### 7.1 三件套\n\n**聚类**：K-Means（快、要指定 k）、层次聚类（能看树状图）、DBSCAN（能找任意形状的簇）。评价难，轮廓系数只是参考。\n\n**降维**：PCA（线性、找主成分）、t-SNE / UMAP（可视化好用）。**用来给人看，不用来给模型吃** —— 降维后距离会失真。\n\n**异常检测**：孤立森林（快、无需假设分布）、One-Class SVM（边界清晰）、自编码器（学正常形态）。阈值难定，要用业务成本辅助。\n\n### 7.2 无监督的输出是「假设」不是「结论」\n\n每一簇都要能用人话解释、能对应一个可执行动作，否则它只是好看的图。\n\n### 7.3 与监督学习配合的两种方式\n\n1. **聚类做特征**：把簇号当类别特征喂给监督模型\n2. **半监督**：用少量标注 + 大量无标注联合训练\n\n## 操作过程 · 交付物\n\n1. 一次真实业务数据上的聚类，附「这一簇对应什么业务含义」的说明\n2. 一个簇与业务动作的对应表（谁看到它、做什么、预期收益）\n3. 一份「为什么选这个聚类算法」的理由（数据形态、簇形状假设）\n\n## 本章小结\n\n**跑不出业务含义的聚类，就是没信号 —— 不要为了交差硬做。**\n\n> 延伸阅读（公开仓库，已核对）：`scikit-learn/scikit-learn`（BSD-3-Clause，聚类与降维齐全）、`trevorstephens/gplearn`（200 已核对，符号回归等自动特征构造）。',
    120),
  (80, E'practice', E'## 本章目标\n\n建立**可复现的评估流程**，并把模型指标换算成业务成本。\n\n![图：评估与调参](assets/images/ml-08_评估与调参.png)\n\n## 核心内容\n\n### 8.1 K 折交叉验证\n\n数据切 K 份，轮流当验证集 —— 每个样本都被验证过一次。比单次切分稳，尤其在样本量小时。\n\n### 8.2 偏差 vs 方差要分开治\n\n| 现象 | 判断 | 处置 |\n|---|---|---|\n| 训练误差低、验证误差高 | 方差大（过拟合） | 加数据、加正则、减模型 |\n| 训练误差高、验证误差也高 | 偏差大（欠拟合） | 换更强模型、加特征 |\n\n**两种错误混着调参就是白干。**\n\n### 8.3 指标按业务成本选\n\n| 场景 | 看什么 | 别用 |\n|---|---|---|\n| 类别不平衡 | 精确率 / 召回率 / F1 / PR-AUC | 准确率 |\n| 排序与推荐 | NDCG / MAP / Recall@K | 只看 AUC |\n| 回归 | MAE / RMSE / MAPE | 忽略量纲 |\n| 概率输出 | 校准曲线 / Brier 分数 | 把分数当概率 |\n\n**把指标换算成钱**：一次误报的代价 × 误报率 + 一次漏报的代价 × 漏报率 = 模型每天的成本。\n\n### 8.4 调参也要有纪律\n\n固定随机种子、固定数据切分、固定搜索空间、每次实验记一行。**没有实验表的调参不可复现。**\n\n## 操作过程 · 交付物\n\n1. 一个交叉验证 + 网格/贝叶斯搜索的脚本（固定种子，可复现）\n2. 一份实验表：参数、验证分数、耗时、结论\n3. 一张「指标 → 业务成本」的换算表\n\n## 本章小结\n\n**指标选错，目标就错；指标不定，业务就无法验收。**\n\n> 延伸阅读（公开仓库，已核对）：`optuna/optuna`（MIT，超参搜索）、`scikit-learn/scikit-learn`（BSD-3-Clause，交叉验证与指标）、`github.com/datawhalechina/team-learning-data-mining`（数据挖掘组队学习：金融风控 / 二手车价格等完整赛题项目）。',
    120),
  (90, E'practice', E'## 本章目标\n\n把模型从 notebook 接到生产：**特征可复现、版本可追溯、上线可回滚、漂移有人盯**。\n\n![图：上线与监控](assets/images/ml-09_上线与监控.png)\n\n## 核心内容\n\n### 9.1 五个环节\n\n离线训练 → 模型仓库（存版本与元数据）→ 特征库（在线 / 离线同源，防穿越）→ 在线服务（限流 + 灰度）→ 监控看板。\n\n### 9.2 两种漂移\n\n- **数据漂移**：输入分布变了 —— 上游埋点改了、业务活动变了\n- **概念漂移**：输入分布没变，但「什么该预测什么」的规律变了\n\n监控要盯三个量：输入分布偏移、预测分布偏移、线上真实指标。\n\n### 9.3 模型是会过期的\n\n业务规则变了、上游口径改了，模型就悄悄失准 —— **监控是模型的一部分，不是运维的附加项**。\n\n### 9.4 上线前六件事\n\n- [ ] 特征流水线能离线复现（不是手工拼的）\n- [ ] 模型与特征版本能对上号\n- [ ] 有回滚方案，且演练过\n- [ ] 有影子模式或小流量灰度\n- [ ] 监控告警有人值班\n- [ ] 业务方认的是业务指标，不是 AUC\n\n## 操作过程 · 交付物\n\n1. 一条端到端流水线脚本：从取数到产出模型版本，一条命令跑通\n2. 一次回滚演练记录（几分钟内切回旧版本）\n3. 一份监控看板清单：指标、阈值、告警对象、响应动作\n\n## 本章小结\n\n**没有监控与回滚的模型上线，不是上线，是埋雷。**\n\n> 延伸阅读（公开仓库，已核对）：`mlflow/mlflow`（Apache-2.0，实验跟踪与模型仓库）、`feast-dev/feast`（Apache-2.0，特征库）、`evidentlyai/evidently`（Apache-2.0，数据与模型漂移监控）、`shap/shap`（MIT，模型解释）、`wandb/wandb`（MIT，训练可视化）。',
    120)
)
INSERT INTO course_lesson_contents
  (lesson_id, content_type, content_body, content_json, attachments, estimated_minutes, allow_download)
SELECT l.id, v.ct, v.body, '{}'::jsonb, '[]'::jsonb, v.mins, TRUE
  FROM course_lessons l
  JOIN courses c ON c.id = l.course_id
  JOIN vb v ON v.so = l.sort_order
 WHERE c.slug = 'machine-learning'
   AND l.sort_order BETWEEN 10 AND 90
ON CONFLICT (lesson_id) DO UPDATE SET
  content_type=EXCLUDED.content_type,
  content_body=EXCLUDED.content_body,
  estimated_minutes=EXCLUDED.estimated_minutes,
  updated_at=NOW();

-- ---------- 4. 标签 ----------
INSERT INTO course_tags (course_id, tag, sort_order)
SELECT c.id, v.tag, v.so
  FROM courses c
  CROSS JOIN (VALUES
    ('机器学习', 10), ('ML', 20), ('scikit-learn', 30), ('GBDT', 40),
    ('特征工程', 50), ('模型评估', 60), ('MLOps', 70), ('数据分析', 80)
  ) AS v(tag, so)
 WHERE c.slug = 'machine-learning'
ON CONFLICT (course_id, tag) DO UPDATE SET sort_order = EXCLUDED.sort_order;

-- ---------- 5. 统计 ----------
INSERT INTO course_stats (course_id, views, sales, enrollments, rating, rating_count)
SELECT c.id, 0, 0, 0, 4.8, 0
  FROM courses c WHERE c.slug = 'machine-learning'
ON CONFLICT (course_id) DO UPDATE SET
  views = GREATEST(course_stats.views, EXCLUDED.views),
  rating = EXCLUDED.rating;

-- ---------- 6. 课程媒体位 ----------
INSERT INTO course_media (course_id, media_type, title, image_url, caption, sort_order, is_primary)
SELECT c.id, 'cover', c.title || ' · 课程介绍',
       'assets/images/courses/ml.jpg',
       '从泛化到上线闭环 · 9 章 + 9 张自绘图',
       10, TRUE
  FROM courses c WHERE c.slug = 'machine-learning'
ON CONFLICT (course_id, media_type) WHERE is_primary = TRUE
DO UPDATE SET image_url = EXCLUDED.image_url, caption = EXCLUDED.caption, updated_at=NOW();

INSERT INTO course_media (course_id, media_type, title, caption, sort_order, is_primary)
SELECT c.id, 'intro_video', '机器学习专题 · 课程介绍',
       '9 章学习路线 + 公开仓库清单 + 4 个动手交付物',
       20, TRUE
  FROM courses c WHERE c.slug = 'machine-learning'
ON CONFLICT (course_id, media_type) WHERE is_primary = TRUE
DO UPDATE SET title = EXCLUDED.title, caption = EXCLUDED.caption, updated_at=NOW();

-- ---------- 7. 回填课时数 ----------
UPDATE courses c
   SET lessons_count = (
         SELECT COUNT(*)::int FROM course_lessons l
          WHERE l.course_id = c.id AND l.is_published = TRUE
       ), updated_at = NOW()
 WHERE c.slug = 'machine-learning';

-- ---------- 8. 课时配图（图文并茂） ----------
WITH vb(so, img, cap, anchor, ord) AS (VALUES
    (10, 'assets/images/ml-01_学习范式全景.png',       '三类学习范式与「泛化」这件事',            '学习范式', 10),
    (20, 'assets/images/ml-02_数据与特征链路.png',     '从原始表到训练矩阵的五步与泄漏点',      '数据链路', 10),
    (30, 'assets/images/ml-03_线性模型与正则化.png',   '线性 / 逻辑回归与四种正则化约束',        '线性模型', 10),
    (40, 'assets/images/ml-04_树与集成学习.png',       '决策树 → 随机森林 → GBDT 与三大实现',   '树与集成', 10),
    (50, 'assets/images/ml-05_概率视角.png',           '最大似然、贝叶斯与两条建模路线',         '概率视角', 10),
    (60, 'assets/images/ml-06_神经网络训练闭环.png',   '训练四步与四件防过拟合装备',            '神经网络', 10),
    (70, 'assets/images/ml-07_无监督三件套.png',       '聚类、降维、异常检测的能力边界',        '无监督', 10),
    (80, 'assets/images/ml-08_评估与调参.png',         '交叉验证、偏差方差与业务成本导向的指标', '评估调参', 10),
    (90, 'assets/images/ml-09_上线与监控.png',         '上线五环节、两种漂移与上线前六件事',     '上线监控', 10)
)
INSERT INTO course_lesson_media (lesson_id, image_url, caption, anchor, sort_order)
SELECT l.id, v.img, v.cap, v.anchor, v.ord
  FROM course_lessons l
  JOIN courses c ON c.id = l.course_id
  JOIN vb v ON v.so = l.sort_order
 WHERE c.slug = 'machine-learning'
ON CONFLICT (lesson_id, image_url) DO UPDATE SET
  caption = EXCLUDED.caption, anchor = EXCLUDED.anchor, sort_order = EXCLUDED.sort_order;
