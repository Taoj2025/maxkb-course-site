-- ==========================================================
-- 课程内容种子 · 2027-01-01
--
-- 把 dl-course.html 里已有的 9 章笔记正文迁移进内容表，
-- 让课程「有骨架也有内容」，后台可在此基础上继续编辑完善。
--
-- ⚠️ 幂等：ON CONFLICT (lesson_id) DO UPDATE
-- ==========================================================

-- ---------- 深度学习专题 9 章（正文来自 dl-course.html 现有笔记）----------
INSERT INTO course_lesson_contents
  (lesson_id, content_type, content_body, content_json, attachments, estimated_minutes, allow_download)
SELECT l.id,
       CASE l.sort_order
         WHEN 10 THEN 'doc'
         WHEN 20 THEN 'doc'
         WHEN 30 THEN 'code'
         WHEN 40 THEN 'code'
         WHEN 50 THEN 'code'
         WHEN 60 THEN 'doc'
         WHEN 70 THEN 'doc'
         WHEN 80 THEN 'doc'
         WHEN 90 THEN 'practice'
       END,
       CASE l.sort_order
         WHEN 10 THEN E'## 本章目标\n\n补齐深度学习所需的数学基础，建立从「线性代数 + 微积分」到「神经网络」的概念桥梁。\n\n## 核心内容\n\n### 1.1 张量与矩阵运算\n\n神经网络的一切计算最终都归结为张量运算。理解 **形状（shape）** 与 **广播（broadcasting）** 是读懂报错的第一把钥匙。\n\n- 标量 → 向量 → 矩阵 → 高维张量\n- 常见 shape 记号：`(N, C, H, W)`（图像批次）、`(N, T, D)`（序列）\n- 广播规则：最后一维对齐，其余维度至少一个为 1\n\n### 1.2 导数与梯度\n\n梯度是「损失函数对每个参数的偏导数向量」，指明了**参数往哪个方向调整能让损失下降**。\n\n- 链式法则：复合函数的导数逐层相乘\n- 偏导数 → 梯度 → 梯度下降：`θ = θ - η·∇L`\n- 学习率 η 的作用：太小收敛慢，太大易震荡/发散\n\n### 1.3 向量空间与范数\n\n- L1 范数：各分量绝对值之和（稀疏化倾向）\n- L2 范数：各分量平方和开根（平滑化倾向）\n- 权重衰减（L2 正则）为何能抑制过拟合\n\n### 1.4 概率基础\n\n- 条件概率与贝叶斯公式\n- 期望、方差与随机变量的直觉\n- 交叉熵损失为何等价于最大似然\n\n## 本章小结\n\n数学工具本身不是重点，重点是建立**「损失 → 梯度 → 参数更新」**的闭环直觉，后续所有训练技巧都建立在这个闭环之上。\n\n> 配套代码：本章提供张量形状自检脚本，覆盖广播常见错误案例。'
         WHEN 20 THEN E'## 本章目标\n\n掌握全连接神经网络（MLP）的完整工作原理，能手写一次前向传播与反向传播，并解释梯度消失的成因。\n\n## 核心内容\n\n### 2.1 网络结构\n\n输入层 → 若干隐藏层 → 输出层。隐藏层宽度的选择是**容量与过拟合的权衡**。\n\n- 前向传播：`a^(l) = σ(W^(l) a^(l-1) + b^(l))`\n- 层数与宽度增加 → 表达能力增强，但也更容易过拟合\n\n### 2.2 激活函数选型对比\n\n| 激活 | 公式 | 优点 | 缺点 |\n|---|---|---|---|\n| Sigmoid | σ(x)=1/(1+e^-x) | 输出可解释为概率 | **梯度消失严重**，仅适合二分类输出层 |\n| Tanh | 2σ(2x)-1 | 零中心 | 同样梯度消失 |\n| ReLU | max(0,x) | 计算快、缓解梯度消失 | 可能**死神经元** |\n| Leaky ReLU | max(αx,x) | 缓解死神经元 | 多一个超参 |\n| GELU / Swish | — | 平滑、表达力强 | 计算略贵 |\n\n### 2.3 反向传播推导\n\n输出层误差：`δ^(L) = (ŷ - y) ⊙ σ''(z^(L))`\n\n逐层递推：`δ^(l) = ((W^(l+1))^T δ^(l+1)) ⊙ σ''(z^(l))`\n\n参数梯度：`∂L/∂W^(l) = δ^(l) (a^(l-1))^T`\n\n### 2.4 梯度消失的成因\n\n连乘多个小于 1 的导数 → 梯度指数级衰减。\n\n- 深层网络（>5 层）在 sigmoid 下几乎无法训练\n- 缓解手段：ReLU 系列、BatchNorm、残差连接、梯度裁剪\n\n### 2.5 初始化策略\n\n| 初始化 | 适用 |\n|---|---|\n| Xavier (Glorot) | tanh / sigmoid |\n| He (Kaiming) | **ReLU 系列（现代默认）** |\n| 正交初始化 | RNN |\n\n> 配套代码：本章从零实现 MLP 前向 + 手写反向传播，与 PyTorch 自动求导结果对齐验证。'
         WHEN 30 THEN E'## 本章目标\n\n吃透卷积核、感受野、池化与步幅的底层逻辑，并能用 PyTorch 手写一个可训练的轻量 CNN。\n\n## 核心内容\n\n### 3.1 为什么用卷积\n\n全连接层的问题：一张 224×224×3 图输入，参数量达 15 万级且**无空间结构先验**。\n\n卷积的两个关键假设：\n- **局部连接**：只关注邻域像素\n- **权重共享**：同一卷积核扫过全图 → 参数量大幅下降\n\n### 3.2 卷积核与感受野\n\n- 卷积核尺寸：3×3 最常用（性价比高）\n- 感受野：单个神经元能"看到"的输入区域\n- 层数越深感受野越大 → 语义层次越高\n\n### 3.3 输出尺寸计算\n\n`out = floor((in + 2p - k) / s) + 1`\n\n参数量：`out_h × out_w × out_c × (k × k × in_c + 1)`\n\n### 3.4 池化与步幅\n\n- Max Pooling：保留最强激活\n- Average Pooling：保留均值信息\n- 现代网络（如 ResNet）**逐渐弃用池化**，改用步幅卷积\n\n### 3.5 特征图与通道\n\n- 浅层：边缘、颜色\n- 中层：纹理、形状\n- 深层：物体部件与语义\n\n### 3.6 常见架构对比\n\n- LeNet-5：手写数字，奠定卷积框架\n- AlexNet：ReLU + Dropout + GPU 训练，引爆 CNN\n- VGG：堆 3×3，小卷积替代大卷积\n- GoogLeNet：Inception 多尺度并行\n\n## 本章小结\n\n卷积是把**空间结构先验**注入模型的关键。理解「局部连接 + 权重共享」，比背网络结构更重要。\n\n> 配套代码：从零实现 Conv2d/BN/ReLU/Pooling 拼装 CNN，在 CIFAR-10 子集上训练到 70%+ 准确率。'
         WHEN 40 THEN E'## 本章目标\n\n理解残差连接为何能让深层网络训得动，并掌握 ResNet 的家族结构与迁移学习要点。\n\n## 核心内容\n\n### 4.1 深层网络的困境\n\n- 梯度消失/爆炸：反向传播连乘导致\n- 退化问题（degradation）：**更深不一定更好**，56 层可能不如 20 层\n\n### 4.2 残差连接原理\n\n把「学习 H(x)」改成「学习残差 F(x) = H(x) - x」。\n\n`y = F(x, {W_i}) + x`\n\n**恒等捷径（identity shortcut）** 让梯度有一条"高速公路"直接回传：\n`∂L/∂x = ∂L/∂y · (1 + ∂F/∂x)`\n\n那个 **1** 就是深层可训的关键。\n\n### 4.3 网络结构\n\n| 变体 | 层数 | 输出通道 | 特点 |\n|---|---|---|---|\n| ResNet-18 | 18 | 64→512 | 快速基线 |\n| ResNet-34 | 34 | 64→512 | 更深一档 |\n| ResNet-50 | 50 | 64→2048 | **瓶颈结构** |\n| ResNet-101/152 | 101/152 | 64→2048 | 深度优先 |\n\n### 4.4 瓶颈结构\n\n1×1 降维 → 3×3 升维 → 1×1 还原，参数量比直接用 3×3 卷积省约 4 倍。\n\n### 4.5 迁移学习\n\n两种策略：\n- **特征提取**：冻结 backbone，只训分类头（小数据集首选）\n- **全参微调**：解冻全部层，用较小学习率\n\n### 4.6 实战要点\n\n- 数据增强：随机裁剪、翻转、颜色抖动\n- 预训练权重：ImageNet 权重对工业数据集迁移效果显著\n- 学习率调度：warmup + cosine decay\n\n## 本章小结\n\n残差连接是深度学习工程化最关键的结构性突破之一 —— 它不是提升精度，而是**让「更深」成为可能**。\n\n> 配套代码：ResNet18 训练全流程 + 冻结/解冻两种迁移学习对照实验。'
         WHEN 50 THEN E'## 本章目标\n\n掌握 RNN/LSTM 的结构原理，理解梯度消失在时序任务中的表现，并完成一个序列分类实战。\n\n## 核心内容\n\n### 5.1 RNN 结构\n\n`h_t = tanh(W_xh x_t + W_hh h_{t-1} + b)`\n\n问题：h_{t-1} 的梯度要连乘 W_hh 的特征值经过 t 步 → **指数衰减或爆炸**。\n\n### 5.2 LSTM 门控机制\n\n三个门 + 一个细胞状态：\n\n| 门 | 作用 | 典型值 |\n|---|---|---|\n| **遗忘门** f_t | 丢弃旧信息 | 0.7 |\n| **输入门** i_t | 写入新信息 | 0.7 |\n| **输出门** o_t | 决定输出多少 | 0.7 |\n\n细胞状态更新（关键）：`c_t = f_t ⊙ c_{t-1} + i_t ⊙ c̃_t`\n\n**加性更新**让梯度可以沿细胞状态直接回传，绕开连乘。\n\n### 5.3 GRU 简化版\n\n只保留更新门与重置门，参数量少 25%，很多任务上效果接近 LSTM。\n\n### 5.4 序列建模实战\n\n- 文本分类：最后隐藏态 / 注意力池化\n- 变长序列：pack_padded_sequence 处理\n- 双向 RNN：同时利用前后文\n\n### 5.5 适用边界\n\n- ✅ 中短序列、需要顺序信息\n- ❌ 长依赖（>100 步）→ 用 Transformer\n- ❌ 并行化需求高 → RNN 天然串行，无法并行\n\n## 本章小结\n\nLSTM 的价值在于**给梯度开一条加法通道**。但序列长度、并行性这两道墙，最终被 Transformer 推倒了。\n\n> 配套代码：手写 LSTM 单元，与 PyTorch nn.LSTM 输出对齐；含正弦波预测与文本分类两个实验。'
         WHEN 60 THEN E'## 本章目标\n\n彻底理解注意力机制与 Transformer 架构 —— 这是现代大模型的共同底座。\n\n## 核心内容\n\n### 6.1 注意力机制\n\n`Attention(Q,K,V) = softmax(QK^T / √d_k) V`\n\n三个角色：\n- **Q（Query）**：我在找什么\n- **K（Key）**：我是什么\n- **V（Value）**：我的内容\n\n### 6.2 为什么除以 √d_k\n\n点积维度越大，方差越大 → softmax 梯度过小。缩放后分布稳定。\n\n### 6.3 多头注意力\n\n把 d 维拆成 h 份并行做注意力再拼接 —— 不同头关注不同关系（语法、指代、语义）。\n\n### 6.4 自注意力 vs 交叉注意力\n\n- 自注意力：Q=K=V=同一序列 → 句内关系\n- 交叉注意力：Q 来自目标，K/V 来自源 → 编码器-解码器\n\n### 6.5 Transformer 编码器块\n\n```\nMultiHeadAttention → Add&Norm → FeedForward → Add&Norm\n```\n\n- **残差连接** + **LayerNorm** 保证可训\n- **位置编码**注入顺序信息（正弦 / 可学习）\n\n### 6.6 位置编码\n\n正弦编码：不同维度对应不同波长，兼顾局部与全局位置信息。\n\n### 6.7 自注意力复杂度\n\n时间 O(n²)、空间 O(n²) → 长序列是瓶颈 → FlashAttention / 稀疏注意力 / 线性注意力等优化方向。\n\n### 6.8 从零实现最小 Transformer\n\n亲手写一遍才能真正理解：\n- ScaledDotProductAttention\n- MultiHeadAttention\n- PositionwiseFeedForward\n- EncoderLayer\n\n## 本章小结\n\nTransformer 把「时序串行计算」变成「全局并行关注」，这是它统治 NLP 的根本原因，也是通向大模型的必经之路。\n\n> 配套代码：从零实现 Transformer 编码器块，与 PyTorch `nn.TransformerEncoder` 逐层输出对齐验证。'
         WHEN 70 THEN E'## 本章目标\n\n理解 BERT 与 GPT 的架构分野，掌握预训练-微调范式，并了解 LoRA 等高效微调方法。\n\n## 核心内容\n\n### 7.1 架构分野\n\n| | BERT | GPT |\n|---|---|---|\n| 结构 | **Encoder-only** | **Decoder-only** |\n| 注意力 | 双向 | 因果（只看左侧） |\n| 预训练目标 | Masked LM | Next Token Prediction |\n| 典型任务 | 理解类 | 生成类 |\n\n### 7.2 BERT 预训练\n\n- **MLM**：随机遮住 15% 词，预测被遮词（双向语境）\n- **NSP**：判断两段是否连续（后续被 RoBERTa 认为收益有限而弃用）\n\n### 7.3 GPT 预训练\n\nNext Token Prediction + 因果掩码，一次前向可预测所有位置 → 数据效率高。\n\n### 7.4 从零训练一个小 GPT\n\n- 语料准备与分词（BPE）\n- 参数量与数据量的匹配经验\n- 学习率 warmup + cosine decay\n- 评估困惑度（Perplexity）\n\n### 7.5 参数高效微调（PEFT）\n\n| 方法 | 可训练参数占比 | 适用 |\n|---|---|---|\n| LoRA | 0.1%–1% | **最常用** |\n| Adapter | ~1% | 多任务 |\n| Prefix Tuning | 极小 | 生成任务 |\n| 全参微调 | 100% | 大算力场景 |\n\n### 7.6 LoRA 原理\n\n冻结原权重 W，只训练低秩增量：`W + ΔW`，其中 `ΔW = BA`（A: d×r, B: r×d, r 很小）。\n\n**秩 r** 是关键超参：任务简单 r=8，复杂任务 r=16~64。\n\n### 7.7 量化部署\n\n- INT8 量化：显存减半，精度损失小\n- INT4 / GPTQ / AWQ：显存再减，精度需实测\n- 推理框架：vLLM（吞吐）、Ollama（本地）、llama.cpp（CPU）\n\n## 本章小结\n\n预训练-微调范式让「小模型适配专有任务」成为可能；LoRA 让这件事在消费级显卡上变得可行。\n\n> 配套代码：从零训练字符级 GPT（含分词、采样、困惑度评估）+ LoRA 微调实操。'
         WHEN 80 THEN E'## 本章目标\n\n掌握三类生成模型的原理与差异，理解扩散模型为何成为当前图像生成的主流。\n\n## 核心内容\n\n### 8.1 GAN：对抗博弈\n\n- **生成器 G**：噪声 → 假样本\n- **判别器 D**：区分真假\n- 训练目标：minmax 博弈\n\n**核心难点**：\n- 模式崩溃（mode collapse）—— 生成样本趋同\n- 训练不稳定、梯度消失/爆炸\n- 缓解：WGAN 损失、谱归一化、渐进式训练\n\n### 8.2 VAE：变分自编码器\n\n`ELBO = 重建误差 + KL 散度`\n\n- 编码器 q(z|x) → 隐变量 z → 解码器 p(x|z)\n- **KL 项**让隐空间接近标准正态 → 可采样\n- 变分推断：用 KL 近似替代真实后验\n\n**输出模糊**是 VAE 的固有问题（重建优先于锐度）。\n\n### 8.3 扩散模型\n\n#### 前向加噪（固定）\n`q(x_t | x_{t-1}) = N(√(1-β_t) x_{t-1}, β_t I)`\n\n简化为一步：`x_t = √ᾱ_t x_0 + √(1-ᾱ_t) ε`\n\n#### 反向去噪（可学习）\n训练网络预测噪声 ε̂：`L = E||ε - ε̂( x_t, t )||²`\n\n#### 采样\n从纯噪声 x_T 逐步反向去噪 → x_0\n\n### 8.4 三类对比\n\n| 维度 | GAN | VAE | Diffusion |\n|---|---|---|---|\n| 训练方式 | 对抗博弈 | 重建+KL | 去噪回归（**稳定**） |\n| 采样速度 | 快（单次前向） | 快 | **慢（多步迭代）** |\n| 样本质量 | 高但不稳定 | 偏模糊 | **最高** |\n| 模式覆盖 | 易崩溃 | 好 | 好 |\n| 训练难度 | 高 | 低 | 中 |\n\n### 8.5 加速采样\n\nDDIM（确定性采样）、Classifier-Free Guidance（CFG）、蒸馏模型。\n\n## 本章小结\n\n扩散模型用「预测噪声」这个稳定的回归目标，绕开了 GAN 的对抗不稳定 —— 这是它取代 GAN 的根本原因。\n\n> 配套代码：MNIST 上实现简化 DDPM 完整流程（加噪、训练、采样）。'
         WHEN 90 THEN E'## 本章目标\n\n把实验变成可交付的模型 —— 掌握迁移学习选型、模型导出、服务化与推理加速的完整工程链路。\n\n## 核心内容\n\n### 9.1 迁移学习选型\n\n| 数据量 | 策略 |\n|---|---|\n| < 1千 | 冻结 backbone + 线性分类头 + 强增强 |\n| 1千–1万 | 解冻后几个 block，微调 lr 用 backbone 的 1/10 |\n| > 1万 | 全参微调 + 较长 schedule |\n\n**工业场景多数落在第二档**：预训练权重 + 部分解冻是性价比最高的起点。\n\n### 9.2 模型导出\n\n**ONNX** 是最通用格式：\n\n```python\ntorch.onnx.export(\n    model, dummy_input, "model.onnx",\n    input_names=["input"], output_names=["output"],\n    dynamic_axes={"input": {0: "batch"}, "output": {0: "batch"}},\n)\n```\n\n`dynamic_axes` 必须设 —— 否则 batch size 被固化为 1，上线直接报错。\n\n### 9.3 推理引擎对比\n\n| 引擎 | 优势 | 适用 |\n|---|---|---|\n| PyTorch 原生 | 简单 | 快速验证 |\n| ONNX Runtime | 跨平台 CPU/GPU | **通用首选** |\n| TensorRT | NVIDIA GPU 最快 | 生产部署 |\n| OpenVINO | Intel 硬件优化 | 边缘设备 |\n\n### 9.4 服务化部署\n\nFastAPI 最小可用示例：\n\n```python\n@app.post("/predict")\ndef predict(req: PredictReq):\n    tensor = preprocess(req.image)\n    with torch.no_grad():\n        out = model(tensor)\n    return postprocess(out)\n```\n\n要点：**预处理必须与训练完全一致**（归一化、resize、通道序）。\n\n### 9.5 推理加速\n\n- **批处理**：GPU 利用率提升最明显\n- **半精度 FP16**：显存减半、吞吐翻倍（需实测精度）\n- **算子融合 / 图优化**：onnxruntime `graph_optimization_level`\n- **量化**：INT8 动态量化，CPU 场景收益显著\n\n### 9.6 监控与迭代\n\n- 记录输入分布漂移\n- 定期用标注集回归验证\n- 低置信度样本回流再训练（主动学习）\n\n## 本章小结\n\n模型训练完 ≠ 交付完成。**部署链路上的每一步（导出精度、前处理一致性、批处理策略）都可能让离线指标归零**，必须端到端验证。\n\n> 配套代码：训练 → ONNX 导出 → FastAPI 服务 → 批量压测的完整链路。'
       END,
       '{}'::jsonb,
       '[]'::jsonb,
       CASE l.sort_order
         WHEN 10 THEN 90  WHEN 20 THEN 120 WHEN 30 THEN 150 WHEN 40 THEN 150
         WHEN 50 THEN 150 WHEN 60 THEN 180 WHEN 70 THEN 150 WHEN 80 THEN 140
         WHEN 90 THEN 240
       END,
       TRUE
  FROM course_lessons l
  JOIN courses c ON c.id = l.course_id
 WHERE c.slug = 'deep-learning-special'
   AND l.sort_order BETWEEN 10 AND 90
ON CONFLICT (lesson_id) DO UPDATE SET
  content_type=EXCLUDED.content_type,
  content_body=EXCLUDED.content_body,
  estimated_minutes=EXCLUDED.estimated_minutes,
  updated_at=NOW();
