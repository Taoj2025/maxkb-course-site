"""
生成「WorkBuddy 办公智能化」专题课的配图（8 张）。

风格对齐既有专题配图（scripts/make-detection-diagrams.py）：
浅底 #FBFAFF、紫色标题、圆角卡片 + 细箭头、Microsoft YaHei。

布局基于「实测文本尺寸」计算，不靠手调坐标 —— 避免文字溢出卡片。
本脚本只依赖 matplotlib + Pillow（可选），跑法：

    python scripts/make-ml-diagrams.py

输出：assets/images/ml-01_ ~ ml-09_ 共 9 张 PNG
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
    # 标题条左侧色条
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
# 01 · 学习范式全景
# ══════════════════════════════════════════════════════════════
def fig01():
    fig, ax = new_fig()
    title(ax, "第 1 章 · 认知", "机器学习到底在做什么：从数据里学一个函数",
          "不是「让机器更聪明」，而是「用历史数据把一个可复现的映射学出来」")

    # 定义
    ax.add_patch(FancyBboxPatch(
        (0.62, 4.5), 14.76, 1.85, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.8, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 5.95, "学习的本质：在样本 (X, y) 上找一个函数 f，使它在没见过的数据上也准",
            fontsize=14.5, color=SLATE, fontweight="bold", va="center", zorder=5)
    ax.text(0.95, 5.42, "关键在「没见过的数据上也准」—— 这叫泛化；训练集分数高不等于模型有用",
            fontsize=12, color=GRAY, va="center", zorder=5)
    ax.text(0.95, 4.92, "所以整个学科都在回答三件事：用什么数据学（数据）、学什么形式的函数（模型）、怎么量它学得好不好（评估）",
            fontsize=12, color=PURPLE, va="center", zorder=5)

    # 三类范式
    kinds = [("监督学习", "有标签", ["分类 · 回归 · 排序"], "标注成本是主要成本", PURPLE, PURPLE_F),
             ("无监督学习", "没标签", ["聚类 · 降维 · 异常检测"], "先假设，再验证", BLUE, BLUE_L),
             ("强化学习", "靠反馈", ["序贯决策 · 有延迟回报"], "试错成本高", TEAL, TEAL_L)]
    x = 0.62
    w = (14.76 - 2 * 0.3) / 3
    for name, tag, lines, note, ac, fl in kinds:
        card(fig, ax, x, 1.05, w, 3.15, name,
             [f"【{tag}】"] + lines + [note], accent=ac, fill=fl, head_fs=14.5)
        x += w + 0.3

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "第一件事永远是问：这是分类还是回归？标签从哪来、准不准、要不要人工复核 —— 标签决定后面所有事",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "ml-01_学习范式全景.png")


# ══════════════════════════════════════════════════════════════
# 02 · 数据与特征链路
# ══════════════════════════════════════════════════════════════
def fig02():
    fig, ax = new_fig()
    title(ax, "第 2 章 · 数据", "从原始表到训练矩阵，中间全是坑",
          "模型只看到最后那张表 —— 前面每一步做错了，模型都会用奇怪的方式给你答案")

    steps = [("原始数据", "业务库 / 日志 / 表格", "口径先对齐", SLATE, "#F1F5F9"),
             ("清洗", "缺失 · 异常 · 重复", "先看分布再动手", BLUE, BLUE_L),
             ("切分", "训练 / 验证 / 测试", "按时间或分组切", TEAL, TEAL_L),
             ("特征", "构造 · 编码 · 缩放", "流水线要可复现", PURPLE, PURPLE_F),
             ("训练矩阵", "X / y", "一行一样本", GOLD, GOLD_F)]
    x = 0.62
    w = (14.76 - 4 * 0.26) / 5
    for i, (name, desc, note, ac, fl) in enumerate(steps):
        ax.add_patch(FancyBboxPatch(
            (x, 3.9), w, 2.1, boxstyle="round,pad=0,rounding_size=0.15",
            linewidth=1.6, edgecolor=ac, facecolor=fl, zorder=2))
        ax.text(x + 0.24, 5.62, name, fontsize=13, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.24, 5.05, desc, fontsize=10.5, color=SLATE, va="center",
                zorder=5, linespacing=1.5)
        ax.text(x + 0.24, 4.25, note, fontsize=10, color=GRAY, va="center", zorder=5)
        if i < 4:
            arrow(ax, x + w + 0.02, 4.95, x + w + 0.24, 4.95)
        x += w + 0.26

    # 泄漏
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.05), 7.4, 2.55, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=ROSE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 3.3, "特征泄漏：模型在偷看答案", fontsize=13, color=ROSE,
            fontweight="bold", va="center", zorder=5)
    leaks = ["用「是否被人工退款」预测「是否会退款」—— 标签的同义词",
             "用「结案时间」预测「结案时长」—— 结果产生之后才有",
             "先做了全量标准化，再切训练/测试 —— 测试集信息漏进训练"]
    for i, t in enumerate(leaks):
        ax.text(0.95, 2.85 - i * 0.62, "· " + t, fontsize=11, color=SLATE,
                va="center", zorder=5)

    # 切分原则
    ax.add_patch(FancyBboxPatch(
        (8.35, 1.05), 7.03, 2.55, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(8.68, 3.3, "切分的三条原则", fontsize=13, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    splits = [("有时间字段", "按时间切，别随机切", "否则等于拿未来预测过去"),
              ("同一实体多行", "按实体分组切", "同一用户不能同时在训练与测试"),
              ("样本量小", "分层 + 交叉验证", "先保证每一类都有代表")]
    y = 2.75
    for name, how, why in splits:
        ax.text(8.68, y, name, fontsize=11, color=PURPLE, fontweight="bold",
                va="center", zorder=5)
        ax.text(10.1, y, how, fontsize=11, color=SLATE, va="center", zorder=5)
        ax.text(12.55, y, why, fontsize=10, color=GRAY, va="center", zorder=5)
        y -= 0.62

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "动手：把一次离线实验的「切分方式」写进文档 —— 写不清切分方式，指标就不可信",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "ml-02_数据与特征链路.png")


# ══════════════════════════════════════════════════════════════
# 03 · 线性模型与正则化
# ══════════════════════════════════════════════════════════════
def fig03():
    fig, ax = new_fig()
    title(ax, "第 3 章 · 线性模型", "线性模型：第一个必须掌握的基准",
          "所有复杂模型都要赢过它 —— 打不过线性模型的复杂模型，没有上线价值")

    # 回归
    ax.add_patch(FancyBboxPatch(
        (0.62, 3.9), 7.1, 2.75, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 6.3, "线性回归：y_hat = w·x + b", fontsize=14, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    ax.text(0.95, 5.75, "最小化平方误差 → 闭式解（正规方程）或梯度下降",
            fontsize=11.5, color=SLATE, va="center", zorder=5)
    ax.text(0.95, 5.25, "可解释性最好：每个系数就是一个特征的影响方向与大小",
            fontsize=11.5, color=SLATE, va="center", zorder=5)
    ax.text(0.95, 4.75, "局限：对非线性关系与特征交互的表达能力弱",
            fontsize=11, color=GRAY, va="center", zorder=5)
    ax.text(0.95, 4.3, "实战：先用它当基线，再看复杂模型能多赚几个点",
            fontsize=11, color=PURPLE, va="center", zorder=5)

    # 分类
    ax.add_patch(FancyBboxPatch(
        (8.35, 3.9), 7.03, 2.75, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=TEAL, facecolor="#FFFFFF", zorder=2))
    ax.text(8.68, 6.3, "逻辑回归：sigmoid(w·x + b)", fontsize=14, color=TEAL,
            fontweight="bold", va="center", zorder=5)
    ax.text(8.68, 5.75, "输出概率 → 取对数似然 → 损失是交叉熵",
            fontsize=11.5, color=SLATE, va="center", zorder=5)
    ax.text(8.68, 5.25, "同样是线性边界，但可调「决策阈值」把召回与精确率换来换去",
            fontsize=11.5, color=SLATE, va="center", zorder=5)
    ax.text(8.68, 4.75, "风控 / 医疗 / 推荐这类要解释的场景，它是默认选项",
            fontsize=11, color=GRAY, va="center", zorder=5)
    ax.text(8.68, 4.3, "注意：概率要校准（Platt / isotonic），不然「0.8」不是真的 80%",
            fontsize=11, color=TEAL, va="center", zorder=5)

    # 正则化四选一
    ax.text(0.62, 3.5, "正则化：同一套模型，四种约束方式", fontsize=13.5, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    regs = [("岭回归 L2", "系数整体变小", "特征多、相关强", PURPLE),
            ("Lasso L1", "系数能变 0", "要稀疏、要选特征", BLUE),
            ("Elastic Net", "L1 + L2", "特征多且相关", TEAL),
            ("不惩罚", "最小化训练损失", "只看基线", GRAY)]
    x = 0.62
    for name, what, when, ac in regs:
        ax.add_patch(FancyBboxPatch(
            (x, 1.05), 3.45, 1.95, boxstyle="round,pad=0,rounding_size=0.15",
            linewidth=1.5, edgecolor=ac, facecolor="#FFFFFF", zorder=2))
        ax.text(x + 0.24, 2.68, name, fontsize=12.5, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.24, 2.2, what, fontsize=11, color=SLATE, va="center", zorder=5)
        ax.text(x + 0.24, 1.75, when, fontsize=10.5, color=GRAY, va="center", zorder=5)
        x += 3.78

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "正则化强度只有一个旋钮，但它同时管住「训练集分数」和「测试集分数」—— 永远在验证集上选，不要看训练集",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "ml-03_线性模型与正则化.png")


# ══════════════════════════════════════════════════════════════
# 04 · 树与集成学习
# ══════════════════════════════════════════════════════════════
def fig04():
    fig, ax = new_fig()
    title(ax, "第 4 章 · 树与集成", "从一棵决策树到工业级 GBDT",
          "表格数据上，GBDT 至今仍是最强性价比的选择 —— 结构化数据尤其如此")

    # 阶梯
    ladder = [("单棵决策树", "可解释、但容易过拟合", "深度一调就崩", SLATE, "#F1F5F9"),
              ("随机森林", "多棵 Bagging 求平均", "稳、抗噪", BLUE, BLUE_L),
              ("GBDT", "串行 boosting，每棵拟合上棵残差", "精度最高", TEAL, TEAL_L),
              ("XGBoost / LightGBM / CatBoost", "工程化实现与优化", "工业标准", PURPLE, PURPLE_F)]
    x = 0.62
    w = (14.76 - 3 * 0.26) / 4
    for name, what, note, ac, fl in ladder:
        ax.add_patch(FancyBboxPatch(
            (x, 3.55), w, 2.5, boxstyle="round,pad=0,rounding_size=0.16",
            linewidth=1.7, edgecolor=ac, facecolor=fl, zorder=2))
        ax.text(x + 0.26, 5.7, name, fontsize=13, color=ac, fontweight="bold",
                va="center", zorder=5, linespacing=1.4)
        ax.text(x + 0.26, 4.85, what, fontsize=11, color=SLATE, va="center",
                zorder=5, linespacing=1.5)
        ax.text(x + 0.26, 4.05, note, fontsize=10.5, color=GRAY, va="center", zorder=5)
        x += w + 0.26

    # 三家对比
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.05), 9.3, 2.2, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 2.95, "三个主流实现怎么选", fontsize=13, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    impl = [("XGBoost", "Apache-2.0", "生态成熟、分布式训练", PURPLE),
            ("LightGBM", "MIT", "大样本更快、直方图分箱", BLUE),
            ("CatBoost", "Apache-2.0", "类别特征不用手工编码", TEAL)]
    x = 0.95
    for name, lic, note, ac in impl:
        ax.text(x, 2.42, name, fontsize=12, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(x, 2.05, lic, fontsize=10, color=GRAY, va="center", zorder=5)
        ax.text(x, 1.68, note, fontsize=10.5, color=SLATE, va="center", zorder=5)
        x += 2.95

    # 关键超参
    ax.add_patch(FancyBboxPatch(
        (10.25, 1.05), 5.13, 2.2, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=ROSE, facecolor="#FFFFFF", zorder=2))
    ax.text(10.58, 2.95, "先动这三个旋钮", fontsize=13, color=ROSE,
            fontweight="bold", va="center", zorder=5)
    knobs = ["学习率（步长）与树数是一对，先定学习率再定树数",
             "最大深度 / 叶子数 —— 主要控制复杂度",
             "子采样与列采样 —— 抗噪、防过拟合"]
    for i, t in enumerate(knobs):
        ax.text(10.58, 2.45 - i * 0.52, "· " + t, fontsize=10.5, color=SLATE,
                va="center", zorder=5, linespacing=1.4)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "调参顺序：先粗后细、先树数后其它；每次只动一个旋钮，并记进实验表",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "ml-04_树与集成学习.png")


# ══════════════════════════════════════════════════════════════
# 05 · 概率视角
# ══════════════════════════════════════════════════════════════
def fig05():
    fig, ax = new_fig()
    title(ax, "第 5 章 · 概率", "似然、贝叶斯与两类建模路线",
          "机器学习的数学底座只有两页纸：最大似然 + 贝叶斯公式")

    # 似然
    ax.add_patch(FancyBboxPatch(
        (0.62, 4.35), 7.1, 2.3, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 6.3, "最大似然：让「看到这批数据的概率」最大", fontsize=14,
            color=PURPLE, fontweight="bold", va="center", zorder=5)
    ax.text(0.95, 5.72, "theta_hat = argmax P(数据 | theta)   —— 取对数变成求和，才能优化",
            fontsize=12, color=SLATE, va="center", zorder=5)
    ax.text(0.95, 5.2, "最小二乘 = 高斯噪声下的最大似然；逻辑回归 = 伯努利噪声下的最大似然",
            fontsize=11.5, color=SLATE, va="center", zorder=5)
    ax.text(0.95, 4.75, "理解这一句，损失函数就不再是背下来的公式",
            fontsize=11, color=GRAY, va="center", zorder=5)

    # 贝叶斯
    ax.add_patch(FancyBboxPatch(
        (8.35, 4.35), 7.03, 2.3, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=TEAL, facecolor="#FFFFFF", zorder=2))
    ax.text(8.68, 6.3, "贝叶斯：后验 ∝ 似然 × 先验", fontsize=14, color=TEAL,
            fontweight="bold", va="center", zorder=5)
    ax.text(8.68, 5.72, "P(y|x) = P(x|y) · P(y) / P(x)",
            fontsize=13, color=SLATE, va="center", zorder=5)
    ax.text(8.68, 5.2, "先验会随着看到的数据更新 —— 这就是「边用边学」的数学解释",
            fontsize=11.5, color=SLATE, va="center", zorder=5)
    ax.text(8.68, 4.75, "朴素贝叶斯假设特征独立，实践中出奇地好用（文本分类的老将）",
            fontsize=11, color=GRAY, va="center", zorder=5)

    # 判别 vs 生成
    ax.text(0.62, 3.95, "两条建模路线", fontsize=13.5, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    routes = [("判别式 Discriminative", "直接建模 P(y|x)", "数据多时更准、要更多样本", PURPLE),
              ("生成式 Generative", "建模 P(x|y) 与 P(y)，再算 P(y|x)", "样本少时更稳、能生成样本", TEAL)]
    x = 0.62
    for name, what, when, ac in routes:
        ax.add_patch(FancyBboxPatch(
            (x, 1.05), 7.3, 2.55, boxstyle="round,pad=0,rounding_size=0.18",
            linewidth=1.6, edgecolor=ac, facecolor="#FFFFFF", zorder=2))
        ax.text(x + 0.28, 3.3, name, fontsize=13, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.28, 2.75, what, fontsize=11.5, color=SLATE, va="center", zorder=5)
        ax.text(x + 0.28, 2.25, when, fontsize=11, color=GRAY, va="center", zorder=5)
        ax.text(x + 0.28, 1.6, "例：逻辑回归 / 决策树 属判别；朴素贝叶斯 / 高斯混合属生成",
                fontsize=10.5, color=GRAY, va="center", zorder=5)
        x += 7.63

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "贝叶斯视角的实用价值：把「阈值怎么定」「要不要先验」变成可讨论的问题，而不是拍脑袋",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "ml-05_概率视角.png")


# ══════════════════════════════════════════════════════════════
# 06 · 神经网络与训练技巧
# ══════════════════════════════════════════════════════════════
def fig06():
    fig, ax = new_fig()
    title(ax, "第 6 章 · 神经网络", "训练闭环与四件防过拟合的装备",
          "训练神经网络不是玄学 —— 它是有明确步骤的优化过程")

    # 闭环
    cycle = [("前向", "算预测值", PURPLE), ("损失", "算差距", BLUE),
             ("反向", "算梯度", TEAL), ("更新", "走一步", GOLD)]
    x = 0.62
    for i, (name, desc, ac) in enumerate(cycle):
        ax.add_patch(FancyBboxPatch(
            (x, 4.35), 2.6, 1.4, boxstyle="round,pad=0,rounding_size=0.14",
            linewidth=1.5, edgecolor=ac, facecolor="#FFFFFF", zorder=2))
        ax.text(x + 1.3, 5.32, name, fontsize=13, color=ac, fontweight="bold",
                ha="center", va="center", zorder=5)
        ax.text(x + 1.3, 4.75, desc, fontsize=10.5, color=GRAY, ha="center",
                va="center", zorder=5)
        if i < 3:
            arrow(ax, x + 2.62, 5.05, x + 2.94, 5.05)
        x += 2.94
    ax.text(11.9, 5.05, "跑完一遍 = 一个 step\n按 batch 重复若干次 = 一个 epoch",
            fontsize=11, color=SLATE, va="center", zorder=5, linespacing=1.5)

    # 四件装备
    ax.text(0.62, 3.95, "四件防过拟合的装备", fontsize=13.5, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    kit = [("权重衰减", "L2 正则，等价于给参数加弹簧", "最省事，先用这个", PURPLE),
           ("Dropout", "训练时随机丢弃一部分神经元", "强制冗余、不共适应", BLUE),
           ("BatchNorm", "把每层输出归一化", "让优化器好走、允许大学习率", TEAL),
           ("早停 + 增强", "验证集不涨就停 + 数据多样化", "最有效的两条", GOLD)]
    x = 0.62
    for name, what, note, ac in kit:
        ax.add_patch(FancyBboxPatch(
            (x, 1.05), 3.45, 2.55, boxstyle="round,pad=0,rounding_size=0.15",
            linewidth=1.5, edgecolor=ac, facecolor="#FFFFFF", zorder=2))
        ax.text(x + 0.24, 3.28, name, fontsize=12.5, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.24, 2.65, what, fontsize=10.5, color=SLATE, va="center",
                zorder=5, linespacing=1.5)
        ax.text(x + 0.24, 1.85, note, fontsize=10.5, color=GRAY, va="center", zorder=5)
        x += 3.78

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "梯度消失先查激活函数与初始化，梯度爆炸先查学习率 —— 这两条能解决八成的「训不出来」",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "ml-06_神经网络训练闭环.png")


# ══════════════════════════════════════════════════════════════
# 07 · 无监督学习
# ══════════════════════════════════════════════════════════════
def fig07():
    fig, ax = new_fig()
    title(ax, "第 7 章 · 无监督", "没有标签时怎么办：三件套",
          "聚类找结构、降维看结构、异常检测找少数 —— 但结论都要人来验证")

    boxes = [
        ("聚类", "把相似的放一起", ["K-Means：快、要指定 k", "层次聚类：能看树状图",
                                "DBSCAN：能找任意形状的簇", "评价难：轮廓系数只是参考"], PURPLE, PURPLE_F),
        ("降维", "把高维压到可看", ["PCA：线性、找主成分", "t-SNE / UMAP：可视化好用",
                                 "用来给人看，不用来给模型吃", "降维后距离会失真"], BLUE, BLUE_L),
        ("异常检测", "找少数派", ["孤立森林：快、无需假设分布", "One-Class SVM：边界清晰",
                              "自编码器：能学正常形态", "阈值难定：要业务成本辅助"], TEAL, TEAL_L),
    ]
    x = 0.62
    w = (14.76 - 2 * 0.3) / 3
    for name, sub, lines, ac, fl in boxes:
        card(fig, ax, x, 2.35, w, 3.6, name, [sub] + lines, accent=ac, fill=fl, head_fs=14.5)
        x += w + 0.3

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.9), 14.76, 1.15, boxstyle="round,pad=0,rounding_size=0.16",
        linewidth=1.6, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 1.72, "无监督的输出是「假设」，不是「结论」", fontsize=12.5, color=ROSE,
            fontweight="bold", va="center", zorder=5)
    ax.text(0.95, 1.28, "每一簇都要能用人话解释、能对应一个可执行动作，否则它只是好看的图 —— 交付时附上「这一簇对应什么业务含义」",
            fontsize=11, color=SLATE, va="center", zorder=5)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.5, boxstyle="round,pad=0,rounding_size=0.12",
        linewidth=1.3, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.53,
            "动手：在自己的业务数据上跑一次聚类，看簇是否对应可识别的业务群体 —— 跑不出含义就是没信号",
            fontsize=11.5, color=ROSE, va="center", zorder=5)
    save(fig, "ml-07_无监督三件套.png")


# ══════════════════════════════════════════════════════════════
# 08 · 评估与调参
# ══════════════════════════════════════════════════════════════
def fig08():
    fig, ax = new_fig()
    title(ax, "第 8 章 · 评估", "怎么证明模型好了：交叉验证与指标选择",
          "指标选错，目标就错了 —— 不平衡数据上准确率 99% 可能什么也没学会")

    # 交叉验证
    ax.add_patch(FancyBboxPatch(
        (0.62, 3.6), 7.4, 2.9, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 6.2, "K 折交叉验证", fontsize=14, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    ax.text(0.95, 5.72, "数据切成 K 份，轮流当验证集 —— 每个样本都被验证过一次",
            fontsize=11.5, color=SLATE, va="center", zorder=5)
    for i in range(5):
        x = 0.95 + i * 1.33
        ax.add_patch(FancyBboxPatch(
            (x, 4.0), 1.2, 0.75, boxstyle="round,pad=0,rounding_size=0.08",
            linewidth=1.2, edgecolor=PURPLE_L,
            facecolor=PURPLE_F if i != 2 else "#FFFFFF", zorder=3))
        ax.text(x + 0.6, 4.38, f"F{i+1}", fontsize=11, color=SLATE, ha="center",
                va="center", zorder=5)
    ax.text(0.95, 3.78, "第 3 折做验证（白），其余做训练（紫）→ 轮换 5 次",
            fontsize=10.5, color=GRAY, va="center", zorder=5)

    # 偏差方差
    ax.add_patch(FancyBboxPatch(
        (8.35, 3.6), 7.03, 2.9, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=TEAL, facecolor="#FFFFFF", zorder=2))
    ax.text(8.68, 6.2, "偏差 vs 方差", fontsize=14, color=TEAL,
            fontweight="bold", va="center", zorder=5)
    ax.text(8.68, 5.6, "训练误差低 + 验证误差高 → 方差大（过拟合）→ 加数据、加正则、减模型",
            fontsize=11, color=SLATE, va="center", zorder=5)
    ax.text(8.68, 5.05, "训练误差高 + 验证误差也高 → 偏差大（欠拟合）→ 换更强的模型、加特征",
            fontsize=11, color=SLATE, va="center", zorder=5)
    ax.text(8.68, 4.45, "最优点在两条曲线的交叉处附近",
            fontsize=11, color=GRAY, va="center", zorder=5)
    ax.text(8.68, 3.95, "这两种错误要分开治，混着调参就是白干",
            fontsize=11, color=TEAL, va="center", zorder=5)

    # 指标选择
    ax.text(0.62, 3.2, "指标怎么选：看业务成本，不看流行度", fontsize=13.5, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    metrics = [("类别不平衡", "查精确率 / 召回率 / F1 / PR-AUC", "别用准确率", ROSE),
               ("排序与推荐", "NDCG / MAP / Recall@K", "看的是位置", BLUE),
               ("回归任务", "MAE / RMSE / MAPE", "看单位与量纲", TEAL),
               ("概率输出", "校准曲线 / Brier 分数", "概率也要准", GOLD)]
    x = 0.62
    for name, what, note, ac in metrics:
        ax.add_patch(FancyBboxPatch(
            (x, 1.05), 3.45, 1.85, boxstyle="round,pad=0,rounding_size=0.15",
            linewidth=1.5, edgecolor=ac, facecolor="#FFFFFF", zorder=2))
        ax.text(x + 0.24, 2.58, name, fontsize=12, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.24, 2.12, what, fontsize=10.5, color=SLATE, va="center",
                zorder=5, linespacing=1.5)
        ax.text(x + 0.24, 1.45, note, fontsize=10.5, color=GRAY, va="center", zorder=5)
        x += 3.78

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "把指标换算成钱：一次误报的代价 × 误报率 + 一次漏报的代价 × 漏报率 = 模型每天的成本",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "ml-08_评估与调参.png")


# ══════════════════════════════════════════════════════════════
# 09 · 上线与监控
# ══════════════════════════════════════════════════════════════
def fig09():
    fig, ax = new_fig()
    title(ax, "第 9 章 · 工程落地", "从 notebook 到线上：闭环与监控",
          "模型上线只是开始 —— 没有监控的模型，会安静地变坏")

    # 链路
    chain = [("离线训练", "定时任务跑训练", "产出模型版本", PURPLE),
             ("模型仓库", "存版本 + 元数据", "可回滚", BLUE),
             ("特征库", "在线/离线同源", "防穿越", TEAL),
             ("在线服务", "实时打分", "限流 + 灰度", GOLD),
             ("监控看板", "分布 · 指标 · 漂移", "异常要有人值班", ROSE)]
    x = 0.62
    w = (14.76 - 4 * 0.24) / 5
    for i, (name, desc, note, ac) in enumerate(chain):
        ax.add_patch(FancyBboxPatch(
            (x, 3.9), w, 2.1, boxstyle="round,pad=0,rounding_size=0.15",
            linewidth=1.6, edgecolor=ac, facecolor="#FFFFFF", zorder=2))
        ax.text(x + 0.24, 5.62, name, fontsize=12.5, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.24, 5.1, desc, fontsize=10.5, color=SLATE, va="center", zorder=5)
        ax.text(x + 0.24, 4.3, note, fontsize=10.5, color=GRAY, va="center", zorder=5)
        if i < 4:
            arrow(ax, x + w + 0.02, 4.95, x + w + 0.22, 4.95)
        x += w + 0.24

    # 漂移
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.05), 7.4, 2.55, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=ROSE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 3.3, "两种漂移", fontsize=13, color=ROSE, fontweight="bold",
            va="center", zorder=5)
    drifts = [("数据漂移", "输入分布变了 —— 上游埋点改了、业务活动变了", PURPLE),
              ("概念漂移", "输入分布没变，但「什么该预测什么」的规律变了", TEAL)]
    for i, (name, desc, ac) in enumerate(drifts):
        ax.text(0.95, 2.78 - i * 0.68, name, fontsize=11.5, color=ac,
                fontweight="bold", va="center", zorder=5)
        ax.text(2.5, 2.78 - i * 0.68, desc, fontsize=11, color=SLATE,
                va="center", zorder=5)
    ax.text(0.95, 1.45, "监控要盯三个量：输入分布偏移、预测分布偏移、线上真实指标",
            fontsize=11, color=GRAY, va="center", zorder=5)

    # 上线前
    ax.add_patch(FancyBboxPatch(
        (8.35, 1.05), 7.03, 2.55, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(8.68, 3.3, "上线前的六件事", fontsize=13, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    checks = ["□ 特征流水线能离线复现（不是手工拼的）", "□ 模型与特征版本能对上号",
              "□ 有回滚方案，且演练过", "□ 有影子模式或小流量灰度",
              "□ 监控告警有人值班", "□ 业务方认的是业务指标，不是 AUC"]
    for i, c in enumerate(checks):
        ax.text(8.68, 2.82 - i * 0.38, c, fontsize=10.5, color=SLATE,
                va="center", zorder=5)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "模型是会过期的：业务规则变了、上游口径改了，模型就悄悄失准 —— 监控是模型的一部分，不是运维的附加项",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "ml-09_上线与监控.png")


if __name__ == "__main__":
    os.makedirs(IMG, exist_ok=True)
    for fn in (fig01, fig02, fig03, fig04, fig05, fig06, fig07, fig08, fig09):
        fn()
    print("✅ 9 张机器学习配图生成完毕 →", IMG)
