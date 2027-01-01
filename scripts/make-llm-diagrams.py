"""
生成「大语言模型」专题课的配图（9 张）。

风格对齐既有专题配图（scripts/make-workbuddy-diagrams.py）：
浅底 #FBFAFF、紫色标题、圆角卡片 + 细箭头、Microsoft YaHei。

布局基于「实测文本尺寸」计算，不靠手调坐标 —— 避免文字溢出卡片。
本脚本只依赖 matplotlib，跑法：

    python scripts/make-llm-diagrams.py

输出：assets/images/llm-01_ ~ llm-09_ 共 9 张 PNG
"""

import os

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
from matplotlib import font_manager

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, "assets", "images")

# ── 中文字体 ──
for cand in [r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\simhei.ttf",
             "/usr/share/fonts/truetype/wqy/wqy-microhei.ttc"]:
    if os.path.exists(cand):
        font_manager.fontManager.addfont(cand)
        plt.rcParams["font.family"] = font_manager.FontProperties(fname=cand).get_name()
        break
plt.rcParams["axes.unicode_minus"] = False

# ── 配色（与既有配图一致）──
PURPLE = "#5B2EBF"
PURPLE_L = "#8B5CF6"
PURPLE_F = "#EDE9FE"
BLUE = "#3B82F6"
BLUE_L = "#DBEAFE"
TEAL = "#0D9488"
TEAL_L = "#CCFBF1"
GOLD = "#B8860B"
GOLD_F = "#F5DEB3"
ROSE = "#BE123C"
ROSE_L = "#FFE4E6"
SLATE = "#334155"
SLATE_L = "#E2E8F0"
GRAY = "#6B7280"
BG = "#FBFAFF"

W, H = 16.0, 9.0          # 数据坐标画布
LS = 1.5


# ══════════════════════════════════════════════════════════════
# 文本尺寸实测（避免溢出）
# ══════════════════════════════════════════════════════════════
def meas(fig, ax, text, fs, ls=LS, bold=False):
    t = ax.text(0, 0, text, fontsize=fs, linespacing=ls, va="top",
                fontweight="bold" if bold else "normal")
    r = fig.canvas.get_renderer()
    bb = t.get_window_extent(renderer=r).transformed(ax.transData.inverted())
    t.remove()
    return float(bb.width), float(bb.height)


def new_fig():
    fig = plt.figure(figsize=(16, 9), dpi=100)
    fig.patch.set_facecolor(BG)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, W)
    ax.set_ylim(0, H)
    ax.axis("off")
    ax.set_facecolor(BG)
    return fig, ax


def title(ax, kicker, main, sub=None):
    """页眉：小标签 + 主标题 + 副标题"""
    ax.text(0.62, H - 0.55, kicker, fontsize=13, color=PURPLE, va="top",
            fontweight="bold")
    ax.text(0.62, H - 1.02, main, fontsize=27, color=SLATE, va="top", fontweight="bold")
    if sub:
        ax.text(0.62, H - 1.72, sub, fontsize=13.5, color=GRAY, va="top")
    ax.plot([0.62, W - 0.62], [H - 2.12, H - 2.12], color="#E4E1F2", lw=1.6)


def card(fig, ax, x, y, w, h, head, lines, accent=PURPLE, fill=PURPLE_F,
         head_fs=15, body_fs=11.5, icon=None, radius=0.16):
    """圆角卡片：标题条 + 正文若干行。返回实际占用高度。"""
    ax.add_patch(FancyBboxPatch(
        (x, y), w, h, boxstyle=f"round,pad=0,rounding_size={radius}",
        linewidth=1.6, edgecolor=accent, facecolor="#FFFFFF", zorder=2))
    ax.add_patch(FancyBboxPatch(
        (x, y + h - 0.62), w, 0.62,
        boxstyle="round,pad=0,rounding_size=0", linewidth=0,
        facecolor=fill, zorder=3))
    ax.add_patch(FancyBboxPatch(
        (x, y + h - 0.62), 0.1, 0.62, boxstyle="square,pad=0",
        linewidth=0, facecolor=accent, zorder=4))
    tx = x + 0.26
    if icon:
        ax.text(tx, y + h - 0.31, icon, fontsize=15, va="center", zorder=5)
        tx += 0.42
    ax.text(tx, y + h - 0.31, head, fontsize=head_fs, color=accent, va="center",
            fontweight="bold", zorder=5)
    ty = y + h - 0.82
    for ln in lines:
        _, lh = meas(fig, ax, ln, body_fs)
        ax.text(x + 0.26, ty, ln, fontsize=body_fs, color=SLATE, va="top",
                zorder=5, linespacing=LS)
        ty -= lh + 0.10
    return h


def arrow(ax, x1, y1, x2, y2, color="#B9B2D6", lw=1.6, style="-|>", rad=0.0):
    ax.add_patch(FancyArrowPatch(
        (x1, y1), (x2, y2), arrowstyle=style, mutation_scale=13,
        linewidth=lw, color=color, zorder=1,
        connectionstyle=f"arc3,rad={rad}", shrinkA=2, shrinkB=2))


def chip(fig, ax, x, y, text, color=PURPLE, fill=PURPLE_F, fs=11):
    w, h = meas(fig, ax, text, fs)
    ax.add_patch(FancyBboxPatch(
        (x, y - h * 0.55), w + 0.34, h * 1.25,
        boxstyle="round,pad=0,rounding_size=0.2", linewidth=1.2,
        edgecolor=color, facecolor=fill, zorder=4))
    ax.text(x + 0.17, y, text, fontsize=fs, color=color, va="center", zorder=5)
    return w + 0.34


def save(fig, name):
    p = os.path.join(IMG, name)
    fig.savefig(p, dpi=100, facecolor=BG)
    plt.close(fig)
    print("OK", name)


# ══════════════════════════════════════════════════════════════
# 01 · 语言模型：从计数到预测
# ══════════════════════════════════════════════════════════════
def fig01():
    fig, ax = new_fig()
    title(ax, "第 1 章 · 语言模型", "语言模型到底在算什么：把「接下一个词」变成概率",
          "一句话定义：给定前文，模型给下一个词（token）的概率分布 —— 全部能力都从这件事长出来")

    # 核心公式卡
    ax.add_patch(FancyBboxPatch(
        (0.62, 4.35), 14.76, 1.9, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.8, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 5.92, "自回归建模（Autoregressive LM）", fontsize=14, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    ax.text(0.95, 5.42, "P(w1…wn) = ∏ P(wi | w1…w(i-1))      训练时用交叉熵，推理时逐 token 采样",
            fontsize=14.5, color=SLATE, va="center", zorder=5)
    ax.text(0.95, 4.85, "一句话 → 一串 token → 一串条件概率；「模型好不好」= 这串概率贴不贴合真实世界",
            fontsize=12, color=GRAY, va="center", zorder=5)

    # 四个阶段
    stages = [
        ("① 计数时代", "N-gram / 朴素贝叶斯", ["统计「词 → 下一个词」频次", "稀疏、无法泛化", "可解释、极便宜"], SLATE, "#F1F5F9"),
        ("② 分布式", "词向量 Word2Vec", ["词 → 稠密向量", "捕获语义相似", "仍是静态表示"], BLUE, BLUE_L),
        ("③ 序列模型", "RNN / LSTM", ["按时间步递归", "长程依赖衰减", "训练不可并行"], TEAL, TEAL_L),
        ("④ 自注意力", "Transformer", ["全连接注意力", "可并行、可扩展", "今天的 LLM 底座"], PURPLE, PURPLE_F),
    ]
    x = 0.62
    w = (14.76 - 3 * 0.24) / 4
    for i, (tag, name, lines, ac, fl) in enumerate(stages):
        card(fig, ax, x, 1.05, w, 2.95, name, [tag] + lines, accent=ac, fill=fl, head_fs=14)
        if i < 3:
            arrow(ax, x + w + 0.02, 2.5, x + w + 0.22, 2.5)
        x += w + 0.24

    # 底部结论
    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.62, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.59,
            "判断一个「像 LLM 的东西」是不是真语言模型，只看一件事：它输出的下一个 token 概率，是不是来自同一套可验证的分布",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "llm-01_语言模型在算什么.png")


# ══════════════════════════════════════════════════════════════
# 02 · Tokenization
# ══════════════════════════════════════════════════════════════
def fig02():
    fig, ax = new_fig()
    title(ax, "第 2 章 · 分词", "Tokenizer：模型眼里的字是怎么切的",
          "计费按 token、成本按 token、上下文按 token —— 分词规则决定三件事")

    # 流程
    steps = [("原文", "把代码交给模型前", PURPLE, PURPLE_F),
             ("预分词", "按空格 / 标点 / 汉字切", BLUE, BLUE_L),
             ("词表查表", "切成词表里的 id", TEAL, TEAL_L),
             ("Embedding", "id → 向量", GOLD, GOLD_F)]
    x = 0.62
    for i, (name, desc, ac, fl) in enumerate(steps):
        ax.add_patch(FancyBboxPatch(
            (x, 5.0), 3.35, 1.15, boxstyle="round,pad=0,rounding_size=0.15",
            linewidth=1.5, edgecolor=ac, facecolor=fl, zorder=2))
        ax.text(x + 0.24, 5.78, name, fontsize=13, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(x + 0.24, 5.32, desc, fontsize=11, color=SLATE, va="center", zorder=5)
        if i < 3:
            arrow(ax, x + 3.4, 5.57, x + 3.62, 5.57)
        x += 3.72

    # 切分示例
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.05), 8.2, 3.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.6, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 4.35, "切分示例（同一句话，不同分词器）", fontsize=13, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    rows = [("英文", "unbelievable", "un · believable", "2 token"),
            ("中文", "大语言模型", "大 · 语言 · 模型", "3 token"),
            ("代码", "def f(x):", "def · f · ( · x · ) :", "6 token"),
            ("混合", "用 RAG 检索", "用 · R · AG · 检索", "4 token")]
    y = 3.82
    for tag, src, mid, cnt in rows:
        ax.text(0.95, y, tag, fontsize=11, color=PURPLE, fontweight="bold", va="center", zorder=5)
        ax.text(1.85, y, src, fontsize=11.5, color=SLATE, va="center", zorder=5)
        ax.text(3.65, y, mid, fontsize=11.5, color=TEAL, va="center", zorder=5)
        ax.text(6.95, y, cnt, fontsize=11.5, color=GRAY, va="center", zorder=5)
        y -= 0.62
    ax.text(0.95, 1.35, "同一段话，token 数可以差 2~3 倍 —— 中文站的成本与上下文预算都按自己的分词器算",
            fontsize=11.5, color=GRAY, va="center", zorder=5)

    # 三个后果
    ax.add_patch(FancyBboxPatch(
        (9.15, 1.05), 6.23, 3.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.6, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(9.48, 4.35, "三个立刻要算的账", fontsize=13, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    for i, (t, d) in enumerate([
            ("① 计费", "输入 + 输出 token 数 × 单价，缓存命中另算"),
            ("② 上下文", "系统提示 + 历史 + 检索结果要挤进同一个窗口"),
            ("③ 效果", "切得稀碎 → 同样的意思占更多 token，长文本先崩")]):
        ax.text(9.48, 3.78 - i * 0.78, t, fontsize=12, color=PURPLE_L,
                fontweight="bold", va="center", zorder=5)
        ax.text(10.25, 3.78 - i * 0.78, d, fontsize=11, color=SLATE, va="center", zorder=5)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "动手：用目标模型的 tokenizer 把你的知识库 chunk 全部切一遍，统计平均 token 数 —— 检索粒度按这个数定，不按字数定",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "llm-02_Tokenizer与成本.png")


# ══════════════════════════════════════════════════════════════
# 03 · Transformer 架构
# ══════════════════════════════════════════════════════════════
def fig03():
    fig, ax = new_fig()
    title(ax, "第 3 章 · 架构", "Transformer 一层长什么样：自绘解剖图",
          "把 Encoder-Decoder 拆成可数的零件，后面调结构 / 改论文 / 排故障都用得上这张图")

    # 左：编码器块
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.15), 4.4, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.92, 6.42, "Encoder Block", fontsize=13.5, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    enc = [("多头自注意力", "Multi-Head Self-Attention", PURPLE),
           ("残差 + LayerNorm", "Add & Norm", BLUE),
           ("前馈网络", "Feed-Forward (FFN)", TEAL),
           ("残差 + LayerNorm", "Add & Norm", BLUE)]
    y = 5.72
    for name, en, ac in enc:
        ax.add_patch(FancyBboxPatch(
            (0.92, y - 0.52), 3.8, 0.86, boxstyle="round,pad=0,rounding_size=0.12",
            linewidth=1.4, edgecolor=ac, facecolor="#FAFAFC", zorder=3))
        ax.text(1.14, y - 0.09, name, fontsize=11.5, color=ac, fontweight="bold",
                va="center", zorder=5)
        y -= 1.24

    # 中：解码器块
    ax.add_patch(FancyBboxPatch(
        (5.35, 1.15), 4.4, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=TEAL, facecolor="#FFFFFF", zorder=2))
    ax.text(5.65, 6.42, "Decoder Block", fontsize=13.5, color=TEAL,
            fontweight="bold", va="center", zorder=5)
    dec = [("掩码自注意力", "Masked Self-Attention", TEAL),
           ("交叉注意力", "Cross-Attention", GOLD),
           ("残差 + LayerNorm", "Add & Norm", BLUE),
           ("前馈网络", "Feed-Forward (FFN)", TEAL)]
    y = 5.72
    for name, en, ac in dec:
        ax.add_patch(FancyBboxPatch(
            (5.65, y - 0.52), 3.8, 0.86, boxstyle="round,pad=0,rounding_size=0.12",
            linewidth=1.4, edgecolor=ac, facecolor="#FAFAFC", zorder=3))
        ax.text(5.87, y - 0.09, name, fontsize=11.5, color=ac, fontweight="bold",
                va="center", zorder=5)
        y -= 1.24

    # 右侧：三条关键路径
    ax.add_patch(FancyBboxPatch(
        (10.08, 1.15), 5.3, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(10.4, 6.42, "三条关键路径", fontsize=13.5, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    paths = [("残差流", "每一层都是「加回去」，梯度不消失 → 层数可以堆到几十上百层", PURPLE),
             ("位置编码", "注意力本身没有顺序概念，靠位置信息把顺序补回来", BLUE),
             ("KV 投影", "Q/K/V 三路投影，决定注意力能不能被缓存复用", GOLD)]
    y = 5.6
    for name, desc, ac in paths:
        ax.text(10.4, y, name, fontsize=12, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(10.4, y - 0.55, desc, fontsize=11, color=SLATE, va="center", zorder=5,
                linespacing=1.4, wrap=True)
        y -= 1.55

    # 箭头
    arrow(ax, 5.02, 3.9, 5.35, 3.9, color=PURPLE_L)
    ax.text(5.19, 4.15, "K/V", fontsize=10, color=PURPLE, ha="center", zorder=5)
    arrow(ax, 9.75, 3.9, 10.08, 3.9, color=TEAL)
    ax.text(9.92, 4.15, "输出", fontsize=10, color=TEAL, ha="center", zorder=5)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "自回归 LLM 只用 Decoder 半边（去掉交叉注意力）；BERT 类编码器模型才用 Encoder —— 看课程要先认清楚是哪一半",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "llm-03_Transformer解剖图.png")


# ══════════════════════════════════════════════════════════════
# 04 · 注意力机制
# ══════════════════════════════════════════════════════════════
def fig04():
    fig, ax = new_fig()
    title(ax, "第 3 章 · 注意力", "注意力到底算了什么：Q · K · V 三步走",
          "这是全课程最该能手算的一段 —— 会算注意力，就不会被「注意力机制」这四个字糊弄过去")

    # 三步
    steps = [
        ("Step 1 · 打分", "score = Q · K^T / √d_k", "每个 query 对每个 key 打一个分数\n分数高 = 更相关", PURPLE, PURPLE_F),
        ("Step 2 · 归一", "softmax(score)", "转成权重，所有 key 的权重和为 1\n再按因果掩码屏蔽未来", BLUE, BLUE_L),
        ("Step 3 · 加权", "output = Σ wi · Vi", "按权重把 value 加起来\n得到每个位置的新表示", TEAL, TEAL_L),
    ]
    x = 0.62
    w = (14.76 - 2 * 0.3) / 3
    for i, (tag, formula, desc, ac, fl) in enumerate(steps):
        ax.add_patch(FancyBboxPatch(
            (x, 3.05), w, 3.05, boxstyle="round,pad=0,rounding_size=0.18",
            linewidth=1.7, edgecolor=ac, facecolor="#FFFFFF", zorder=2))
        ax.add_patch(FancyBboxPatch(
            (x, 5.48), w, 0.62, boxstyle="round,pad=0,rounding_size=0",
            linewidth=0, facecolor=fl, zorder=3))
        ax.text(x + 0.28, 5.79, tag, fontsize=13, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.28, 4.95, formula, fontsize=15, color=SLATE,
                fontweight="bold", va="center", zorder=5)
        ax.text(x + 0.28, 3.95, desc, fontsize=11.5, color=GRAY, va="center",
                zorder=5, linespacing=1.6)
        if i < 2:
            arrow(ax, x + w + 0.03, 4.55, x + w + 0.27, 4.55)
        x += w + 0.3

    # 手算例子
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.05), 14.76, 1.72, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.6, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 2.48, "手算一遍（4 个 token 的注意力权重）", fontsize=13, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    ax.text(0.95, 2.05,
            "句子「今天 / 天气 / 很 / 好」中 query=「好」时，注意力权重约 ——",
            fontsize=11.5, color=SLATE, va="center", zorder=5)
    vals = [("今天", 0.06), ("天气", 0.14), ("很", 0.71), ("好", 0.09)]
    x = 6.6
    for name, v in vals:
        w = 1.5
        ax.add_patch(FancyBboxPatch(
            (x, 1.35), w, 0.52, boxstyle="round,pad=0,rounding_size=0.1",
            linewidth=1.2, edgecolor=PURPLE_L, facecolor=PURPLE_F, zorder=4))
        ax.text(x + w / 2, 1.61, name, fontsize=11, color=SLATE, ha="center",
                va="center", zorder=5)
        ax.text(x + w / 2, 2.02, f"{v:.2f}", fontsize=11.5, color=PURPLE,
                fontweight="bold", ha="center", va="center", zorder=5)
        x += w + 0.22
    ax.text(12.9, 1.61, "「很」权重最高 ——\n模型在此处判断「程度」", fontsize=10.5, color=GRAY,
            va="center", zorder=5, linespacing=1.5)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "多头的意义：同一个词在不同头里关注不同东西（有的盯句法，有的盯指代）—— 单头只有一种看法，多头才有分工",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "llm-04_注意力三步走.png")


# ══════════════════════════════════════════════════════════════
# 05 · 预训练与缩放定律
# ══════════════════════════════════════════════════════════════
def fig05():
    fig, ax = new_fig()
    title(ax, "第 5 章 · 预训练", "预训练在做什么：下一个词预测就是全部",
          "「模型 = 数据 + 算力 + 参数」的三角，以及 Chinchilla 给出的配比")

    # 流程
    flow = [("海量语料", "网页 · 代码 · 书籍\n清洗、去重、过滤", SLATE, "#F1F5F9"),
            ("token 序列", "分词 → 变成 id 流", BLUE, BLUE_L),
            ("下一个词预测", "并行预测每个位置的\n下一个 token", PURPLE, PURPLE_F),
            ("梯度下降", "交叉熵损失反传\n更新权重", TEAL, TEAL_L)]
    x = 0.62
    w = (14.76 - 3 * 0.28) / 4
    for i, (name, desc, ac, fl) in enumerate(flow):
        ax.add_patch(FancyBboxPatch(
            (x, 4.45), w, 1.5, boxstyle="round,pad=0,rounding_size=0.16",
            linewidth=1.6, edgecolor=ac, facecolor=fl, zorder=2))
        ax.text(x + 0.26, 5.62, name, fontsize=12.5, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.26, 5.02, desc, fontsize=10.5, color=SLATE, va="center",
                zorder=5, linespacing=1.5)
        if i < 3:
            arrow(ax, x + w + 0.03, 5.2, x + w + 0.25, 5.2)
        x += w + 0.28

    # 三角
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.05), 7.3, 3.1, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.6, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 3.85, "规模三角：三者一起涨才有意义", fontsize=13, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    tri = [("数据", "tokens 越多越好，但要有质量", PURPLE),
           ("算力", "FLOPs ≈ 6 × 参数量 × token 数", BLUE),
           ("参数", "模型容量，太大反而吃不饱", TEAL)]
    y = 3.25
    for name, desc, ac in tri:
        ax.text(0.95, y, name, fontsize=12, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(1.9, y, desc, fontsize=11, color=SLATE, va="center", zorder=5)
        y -= 0.66

    # Chinchilla
    ax.add_patch(FancyBboxPatch(
        (8.25, 1.05), 7.13, 3.1, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(8.58, 3.85, "Chinchilla 修正（2022）", fontsize=13, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    ax.text(8.58, 3.32, "同样算力下，参数与数据「一起涨」才划算", fontsize=11.5,
            color=SLATE, va="center", zorder=5)
    ax.text(8.58, 2.86, "经验配比：训练 token 数 ≈ 20 × 参数量", fontsize=12.5,
            color=PURPLE, fontweight="bold", va="center", zorder=5)
    ax.text(8.58, 2.32, "含义：老一代「参数巨大、数据不足」的模型 ——", fontsize=11,
            color=SLATE, va="center", zorder=5)
    ax.text(8.58, 1.95, "同算力下换更小更聪明的模型，效果反而更好", fontsize=11,
            color=GRAY, va="center", zorder=5)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "别自己从零预训练：算力预算不够时，同算力下小模型 + 好数据 + 后训练，才是团队能打出的最优解",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "llm-05_预训练与缩放定律.png")


# ══════════════════════════════════════════════════════════════
# 06 · 后训练三件套
# ══════════════════════════════════════════════════════════════
def fig06():
    fig, ax = new_fig()
    title(ax, "第 6 章 · 后训练", "把「会说话」调成「听指挥」：SFT / LoRA / DPO",
          "绝大多数团队真正要做的只有这三件事 —— 选错顺序，钱和时间都白花")

    cols = [
        ("SFT · 监督微调", "教它「该怎么答」", ["数据：高质量「指令 → 回答」对",
                                        "形式：全参训练 / LoRA 轻量微调",
                                        "作用：把「续写文本」变成「回答问题」",
                                        "成本：数据难获取，效果立竿见影"], PURPLE, PURPLE_F),
        ("LoRA · 低秩适配", "用小成本改大模型", ["只训练低秩增量矩阵",
                                        "原权重冻结 → 显存与存储都小",
                                        "可插拔：同一个底座挂多个业务适配器",
                                        "典型：LoRA / QLoRA"], BLUE, BLUE_L),
        ("DPO · 偏好对齐", "教它「哪种更好」", ["数据：成对偏好（回答 A 优于 B）",
                                          "不单设奖励模型，直接优化偏好差",
                                          "作用：对齐人类偏好、抑制有害输出",
                                          "效果：更稳，但更吃数据质量"], TEAL, TEAL_L),
    ]
    x = 0.62
    w = (14.76 - 2 * 0.3) / 3
    for name, sub, lines, ac, fl in cols:
        card(fig, ax, x, 2.05, w, 3.95, name, [sub] + lines, accent=ac, fill=fl, head_fs=14)
        x += w + 0.3

    # 顺序
    ax.text(0.62, 1.62, "推荐顺序", fontsize=13, color=SLATE, fontweight="bold", va="center")
    seq = [("① 选底座", "开源模型 or API，谁快用谁", SLATE),
           ("② SFT", "先把格式与业务口径教会它", PURPLE),
           ("③ 偏好对齐", "再把「好答案的样子」对齐", TEAL),
           ("④ 回归评测", "每一步都要有评测集兜底", GOLD)]
    x = 2.5
    for name, desc, ac in seq:
        w2 = 2.95
        ax.add_patch(FancyBboxPatch(
            (x, 1.2), w2, 0.85, boxstyle="round,pad=0,rounding_size=0.12",
            linewidth=1.4, edgecolor=ac, facecolor="#FFFFFF", zorder=3))
        ax.text(x + 0.18, 1.78, name, fontsize=11.5, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.18, 1.45, desc, fontsize=10.5, color=GRAY, va="center", zorder=5)
        x += w2 + 0.24

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "评测集要在做 SFT 之前就准备好 —— 否则「变好了」只是感觉，回归时才发现改坏了就晚了",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "llm-06_后训练三件套.png")


# ══════════════════════════════════════════════════════════════
# 07 · 推理部署栈
# ══════════════════════════════════════════════════════════════
def fig07():
    fig, ax = new_fig()
    title(ax, "第 8 章 · 推理部署", "把模型跑起来：分层栈与四个省显存开关",
          "同一份权重，推理侧的可调空间比训练侧大得多 —— 很多「模型太大跑不动」其实是配置问题")

    # 分层栈
    layers = [("应用层", "你的业务代码 · 检索 · 提示词拼装", PURPLE, PURPLE_F),
              ("服务层", "OpenAI 兼容接口 · 并发 · 限流 · 缓存", BLUE, BLUE_L),
              ("推理引擎", "vLLM / SGLang / llama.cpp —— 决定吞吐与延迟", TEAL, TEAL_L),
              ("运行时", "GPU / CPU / 边缘设备 · 显存与算力", GOLD, GOLD_F)]
    y = 5.85
    for name, desc, ac, fl in layers:
        ax.add_patch(FancyBboxPatch(
            (0.62, y - 0.55), 7.4, 0.95, boxstyle="round,pad=0,rounding_size=0.13",
            linewidth=1.5, edgecolor=ac, facecolor=fl, zorder=2))
        ax.text(0.92, y - 0.07, name, fontsize=12.5, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(2.55, y - 0.07, desc, fontsize=11, color=SLATE, va="center", zorder=5)
        if y > 5.9:
            arrow(ax, 4.3, y - 0.6, 4.3, y - 1.02, color="#B9B2D6")
        y -= 1.15

    # 四个开关
    ax.add_patch(FancyBboxPatch(
        (8.35, 1.05), 7.03, 5.7, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(8.68, 6.42, "四个省显存开关", fontsize=13.5, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    knobs = [("① 量化", "权重压到 8bit / 4bit，显存降一半以上，精度小掉", PURPLE),
             ("② KV Cache", "把历史 token 的 K/V 缓存起来，重复生成省算力", BLUE),
             ("③ 批处理", "多个请求一起跑，吞吐上去、延迟略增", TEAL),
             ("④ 分页管理", "显存不够时的最后一根稻草：按需换入换出", GOLD)]
    y = 5.85
    for name, desc, ac in knobs:
        ax.text(8.68, y, name, fontsize=12, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(8.68, y - 0.52, desc, fontsize=11, color=SLATE, va="center", zorder=5,
                linespacing=1.4)
        y -= 1.18

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "选型口诀：先看显存装不装得下（量化）→ 再看并发够不够（批处理）→ 最后才谈换模型",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "llm-07_推理部署栈.png")


# ══════════════════════════════════════════════════════════════
# 08 · 上下文工程与 RAG
# ══════════════════════════════════════════════════════════════
def fig08():
    fig, ax = new_fig()
    title(ax, "第 9 章 · 上下文工程", "上下文是有限预算：怎么花才值",
          "很多「模型答得不好」，真正的原因是提示词里塞了太多没用的东西")

    # 预算条
    ax.add_patch(FancyBboxPatch(
        (0.62, 4.6), 14.76, 1.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 5.85, "一次调用的上下文预算（示意）", fontsize=13, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    segs = [("系统提示", 18, PURPLE, PURPLE_F), ("工具定义", 12, BLUE, BLUE_L),
            ("检索片段", 30, TEAL, TEAL_L), ("历史对话", 25, GOLD, GOLD_F),
            ("留白", 15, "#F1F5F9", "#F8FAFC")]
    x = 0.95
    for name, pct, ac, fl in segs:
        w = 14.1 * pct / 100
        ax.add_patch(FancyBboxPatch(
            (x, 4.9), w, 0.62, boxstyle="round,pad=0,rounding_size=0.08",
            linewidth=1.2, edgecolor=ac, facecolor=fl, zorder=3))
        ax.text(x + w / 2, 5.21, name, fontsize=10.5, color=SLATE, ha="center",
                va="center", zorder=5)
        x += w
    ax.text(0.95, 4.72, "留白那一段不是浪费 —— 输出也要占位置，先给答案留够字数",
            fontsize=11, color=GRAY, va="center", zorder=5)

    # RAG 链路
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.05), 9.0, 3.25, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.6, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 3.98, "RAG 链路：检索质量决定答案质量", fontsize=13, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    rag = [("切分", "chunk 大小按 token 定，别按字数", PURPLE),
           ("向量化", "用 embedding 模型把 chunk 变成向量", BLUE),
           ("召回", "向量检索 + 关键词检索混合", TEAL),
           ("重排", "rerank 模型把最相关的顶上来", GOLD),
           ("拼装", "塞进提示词，带上出处", ROSE)]
    x = 0.95
    for i, (name, desc, ac) in enumerate(rag):
        ax.add_patch(FancyBboxPatch(
            (x, 2.15), 1.62, 1.15, boxstyle="round,pad=0,rounding_size=0.13",
            linewidth=1.4, edgecolor=ac, facecolor="#FFFFFF", zorder=3))
        ax.text(x + 0.81, 2.98, name, fontsize=11.5, color=ac, fontweight="bold",
                ha="center", va="center", zorder=5)
        ax.text(x + 0.81, 2.5, desc, fontsize=9.5, color=GRAY, ha="center",
                va="center", zorder=5, linespacing=1.4)
        if i < 4:
            arrow(ax, x + 1.64, 2.72, x + 1.78, 2.72)
        x += 1.78

    # 常见坑
    ax.add_patch(FancyBboxPatch(
        (9.95, 1.05), 5.43, 3.25, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.6, edgecolor=ROSE, facecolor="#FFFFFF", zorder=2))
    ax.text(10.28, 3.98, "三个最常见的坑", fontsize=13, color=ROSE,
            fontweight="bold", va="center", zorder=5)
    pits = ["① 检索到了但塞不进上下文 —— 先砍历史，再砍 chunk",
            "② 答案没有出处 → 模型开始编 —— 强制引用原文片段",
            "③ 只做向量检索 —— 专有名词、编号类查询必须混关键词"]
    for i, t in enumerate(pits):
        ax.text(10.28, 3.35 - i * 0.72, t, fontsize=11, color=SLATE, va="center",
                zorder=5, linespacing=1.5)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "做 RAG 先量三件事：召回命中率、上下文占比、答案引用率 —— 没有这三个数，别谈优化",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "llm-08_上下文工程与RAG.png")


# ══════════════════════════════════════════════════════════════
# 09 · 评测与安全
# ══════════════════════════════════════════════════════════════
def fig09():
    fig, ax = new_fig()
    title(ax, "第 10 章 · 评测安全", "怎么证明它变好了：评测维度与安全红线",
          "评测不是最后一步，是每一步都要做的事 —— 没有评测集的微调等于闭眼改车")

    # 评测维度
    ax.text(0.62, 6.1, "四维评测（每个维度都要有可复现的数据集）", fontsize=13.5,
            color=SLATE, fontweight="bold", va="center", zorder=5)
    dims = [("能力", "通用任务 + 领域任务\n基准：MMLU / C-Eval / GSM8K", PURPLE, PURPLE_F),
            ("业务", "自建业务集\n口径对齐、答案可验收", BLUE, BLUE_L),
            ("安全", "越狱 / 敏感 / 注入\n基准：AdvBench 类", ROSE, ROSE_L),
            ("成本", "token / 延迟 / 单次成本\n换算成业务口径", TEAL, TEAL_L)]
    x = 0.62
    w = (14.76 - 3 * 0.26) / 4
    for name, desc, ac, fl in dims:
        ax.add_patch(FancyBboxPatch(
            (x, 4.0), w, 1.65, boxstyle="round,pad=0,rounding_size=0.15",
            linewidth=1.6, edgecolor=ac, facecolor=fl, zorder=2))
        ax.text(x + 0.26, 5.32, name, fontsize=13, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.26, 4.68, desc, fontsize=10.5, color=SLATE, va="center",
                zorder=5, linespacing=1.5)
        x += w + 0.26

    # 安全红线
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.05), 8.6, 2.65, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=ROSE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 3.38, "安全三类风险与对策", fontsize=13, color=ROSE,
            fontweight="bold", va="center", zorder=5)
    risks = [("幻觉", "编造事实 → 强制引用 + 拒答策略 + 人工复核点", PURPLE),
             ("越狱", "绕过限制 → 输入输出双向过滤 + 审计日志", ROSE),
             ("注入", "文档里藏指令 → 检索内容与指令分层隔离", BLUE)]
    y = 2.72
    for name, desc, ac in risks:
        ax.text(0.95, y, name, fontsize=12, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(2.05, y, desc, fontsize=11, color=SLATE, va="center", zorder=5)
        y -= 0.68

    # 交付前清单
    ax.add_patch(FancyBboxPatch(
        (9.55, 1.05), 5.83, 2.65, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(9.88, 3.38, "上线前必须回答的 5 个问题", fontsize=13, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    checks = ["出错了谁来兜底？", "成本封顶了吗？", "数据出去了吗？",
              "换个模型还能用吗？", "出问题时能回滚吗？"]
    for i, c in enumerate(checks):
        ax.text(9.88, 2.82 - i * 0.44, "□ " + c, fontsize=11, color=SLATE,
                va="center", zorder=5)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "给业务方的承诺要落到可测的数字上：准确率 / 单次成本 / P95 延迟 —— 三个数都没有，就不要承诺「更智能」",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "llm-09_评测与安全.png")


# ══════════════════════════════════════════════════════════════
# 10 · 开源模型生态全景
# ══════════════════════════════════════════════════════════════
def fig10():
    fig, ax = new_fig()
    title(ax, "第 6 章 · 生态", "开源模型生态：底座、框架、教程三条线",
          "公开资料（GitHub / Gitee）足够撑起一整套自学路线 —— 关键是知道去哪拿")

    # 三层
    bands = [
        ("模型底座（GitHub 官方仓库）", ["Qwen3 · Qwen-Agent", "DeepSeek-V3", "GLM-4",
                                        "MiniCPM · InternLM · Yi"], PURPLE, PURPLE_F),
        ("训练与推理框架", ["transformers · peft · tokenizers", "vLLM · llama.cpp · MLX",
                            "lm-evaluation-harness"], BLUE, BLUE_L),
        ("中文公开教程（Gitee / GitHub）", ["Happy-LLM · so-large-lm · self-llm",
                                        "动手学大模型 · llm-course"], TEAL, TEAL_L),
    ]
    x = 0.62
    w = (14.76 - 2 * 0.3) / 3
    for name, lines, ac, fl in bands:
        ax.add_patch(FancyBboxPatch(
            (x, 3.25), w, 3.5, boxstyle="round,pad=0,rounding_size=0.18",
            linewidth=1.8, edgecolor=ac, facecolor="#FFFFFF", zorder=2))
        ax.add_patch(FancyBboxPatch(
            (x, 6.13), w, 0.62, boxstyle="round,pad=0,rounding_size=0",
            linewidth=0, facecolor=fl, zorder=3))
        ax.text(x + 0.26, 6.44, name, fontsize=12.5, color=ac, fontweight="bold",
                va="center", zorder=5)
        y = 5.4
        for ln in lines:
            ax.text(x + 0.26, y, "· " + ln, fontsize=11.5, color=SLATE, va="center", zorder=5)
            y -= 0.62
        x += w + 0.3

    # 三条自学路线
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.05), 14.76, 1.9, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 2.65, "按目标选路线（都是公开仓库，边读边跑）", fontsize=13, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    routes = [("想懂原理", "nanoGPT / minGPT 读源码", PURPLE),
              ("想训自己的模型", "llm.c / llm-course 实验", BLUE),
              ("想上生产", "vLLM / llama.cpp 部署", TEAL)]
    x = 0.95
    for name, desc, ac in routes:
        ax.add_patch(FancyBboxPatch(
            (x, 1.3), 4.4, 1.0, boxstyle="round,pad=0,rounding_size=0.12",
            linewidth=1.4, edgecolor=ac, facecolor="#FAFAFC", zorder=3))
        ax.text(x + 0.22, 2.0, name, fontsize=12, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.22, 1.62, desc, fontsize=11, color=GRAY, va="center", zorder=5)
        x += 4.75

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "读公开仓库源码是最快的补课方式：模型卡 + 推理脚本 + 一份评测脚本，三件套看完就超过一半教程",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "llm-10_开源模型生态全景.png")


if __name__ == "__main__":
    os.makedirs(IMG, exist_ok=True)
    for fn in (fig01, fig02, fig03, fig04, fig05, fig06, fig07, fig08, fig09, fig10):
        fn()
    print("✅ 10 张大语言模型配图生成完毕 →", IMG)
