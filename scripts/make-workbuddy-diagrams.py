"""
生成「WorkBuddy 办公智能化」专题课的配图（8 张）。

风格对齐既有专题配图（scripts/make-detection-diagrams.py）：
浅底 #FBFAFF、紫色标题、圆角卡片 + 细箭头、Microsoft YaHei。

布局基于「实测文本尺寸」计算，不靠手调坐标 —— 避免文字溢出卡片。
本脚本只依赖 matplotlib + Pillow（可选），跑法：

    python scripts/make-workbuddy-diagrams.py

输出：assets/images/wb-01_ ~ wb-08_ 共 8 张 PNG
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
# 01 · 能力全景：三大产品形态 + 能力分层
# ══════════════════════════════════════════════════════════════
def fig01():
    fig, ax = new_fig()
    title(ax, "产品认知", "WorkBuddy 能力全景：三个形态，一套底座",
          "同一个智能体内核，按使用场景封装成三种产品 —— 想清楚用哪个形态，是落地第一步")

    # 底座
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.05), W - 1.24, 1.05,
        boxstyle="round,pad=0,rounding_size=0.16", linewidth=1.8,
        edgecolor=TEAL, facecolor=TEAL_L, zorder=2))
    ax.text(0.95, 1.72, "共用底座：自主任务规划引擎 + 多模型调度（混元 Hy3 / DeepSeek / GLM / Kimi）",
            fontsize=13, color=TEAL, va="center", fontweight="bold", zorder=4)
    ax.text(0.95, 1.32, "技能中心 · 连接器 · 资料库 · 定时任务 · 记忆系统 —— 形态不同，这一层是同一套",
            fontsize=11.5, color=SLATE, va="center", zorder=4)

    forms = [
        ("①", "WorkBuddy", "全场景职场 AI 智能体\n桌面工作台",
         ["一句话下达任务 → 自主规划执行", "交付文档 / 表格 / PPT / 报告", "面向：全岗位"], PURPLE, PURPLE_F),
        ("②", "WorkBuddy Code", "AI 原生全生命周期编程",
         ["IDE / 插件 / CLI 三形态", "Figma 转码、代码审查", "面向：产品 / 设计师 / 开发"], BLUE, BLUE_L),
        ("③", "WMA 托管智能体", "Managed Agents + Agent Runtime",
         ["智能体托管运行，不依赖个人电脑", "企业 IT 统一纳管账号与策略", "面向：企业 IT / 平台工程"], GOLD, GOLD_F),
    ]
    x = 0.62
    w = (W - 1.24 - 0.6) / 3
    for icon, name, kind, lines, ac, fl in forms:
        card(fig, ax, x, 2.45, w, 3.55, name, ["【%s】" % kind.replace("\n", " ")] + lines,
             accent=ac, fill=fl, icon=icon, head_fs=16)
        ax.text(x + 0.3, 2.85, icon, fontsize=30, va="center", zorder=6)
        x += w + 0.3

    # 规模数据
    stats = [("90 亿", "累计任务请求"), ("2097 万", "月访问量（2026-06）"),
             ("50%", "中国企业 500 强渗透"), ("20 万+", "上架 Skills")]
    x = 0.62
    for num, lab in stats:
        ax.text(x, 0.62, num, fontsize=21, color=PURPLE, fontweight="bold", va="center")
        ax.text(x, 0.18, lab, fontsize=11, color=GRAY, va="center")
        x += (W - 1.24) / 4
    save(fig, "wb-01_能力全景.png")


# ══════════════════════════════════════════════════════════════
# 02 · 工作台界面地图
# ══════════════════════════════════════════════════════════════
def fig02():
    fig, ax = new_fig()
    title(ax, "第 2 章 · 上手", "工作台界面地图：先把这几个入口认全",
          "界面元素会随版本微调，但「导航在哪、模式怎么切、权限在哪」这三件事是稳定的")

    # 左侧导航
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.35), 4.3, 5.4, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.6, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(0.92, 6.42, "左侧导航栏", fontsize=13.5, color=SLATE, fontweight="bold", va="center", zorder=5)
    nav = [("①", "新建任务", "从这里开始下达任务", PURPLE),
           ("②", "专家 · 技能 · 连接器", "三种能力的集中入口", BLUE),
           ("③", "定时任务", "让 AI 到点自己开工", TEAL),
           ("④", "资料库", "长期沉淀与跨项目复用", GOLD),
           ("⑤", "更多 / 灵感", "模板与示例提示词", GRAY)]
    y = 5.75
    for icon, name, desc, ac in nav:
        ax.text(0.92, y, icon, fontsize=14, va="center", zorder=5)
        ax.text(1.42, y, name, fontsize=13, color=SLATE, va="center", fontweight="bold", zorder=5)
        ax.text(1.42, y - 0.34, desc, fontsize=10.5, color=GRAY, va="center", zorder=5)
        y -= 0.98

    # 输入区
    ax.add_patch(FancyBboxPatch(
        (5.35, 3.62), 10.05, 3.13, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.6, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(5.68, 6.42, "输入区", fontsize=13.5, color=SLATE, fontweight="bold", va="center", zorder=5)

    ax.add_patch(FancyBboxPatch(
        (5.68, 5.15), 9.4, 0.95, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=SLATE_L, facecolor="#FAFAFC", zorder=3))
    ax.text(5.95, 5.62, "在这里用自然语言描述任务…", fontsize=12, color=GRAY, va="center", zorder=5)
    ax.text(12.6, 5.62, "@ 添加上下文", fontsize=11, color=PURPLE, va="center", zorder=5)
    ax.text(12.6, 5.28, "/ 调用技能与指令", fontsize=11, color=BLUE, va="center", zorder=5)

    ax.text(5.68, 4.92, "「+」菜单 —— 一次挂载五类上下文：", fontsize=12, color=SLATE, va="center", zorder=5)
    x = 5.68
    for t, ac, fl in [("添加文件", SLATE, SLATE_L), ("模式", PURPLE, PURPLE_F),
                       ("专家", BLUE, BLUE_L), ("技能", TEAL, TEAL_L), ("连接器", GOLD, GOLD_F)]:
        x += chip(fig, ax, x, 4.52, t, ac, fl) + 0.22

    # 左下角
    ax.add_patch(FancyBboxPatch(
        (5.68, 3.78), 4.6, 0.46, boxstyle="round,pad=0,rounding_size=0.12",
        linewidth=1.3, edgecolor=SLATE_L, facecolor="#FAFAFC", zorder=3))
    ax.text(5.9, 4.01, "工作空间选择", fontsize=11, color=SLATE, va="center", zorder=5)
    ax.text(10.55, 4.01, "权限开关（默认权限 / 允许完全访问）",
            fontsize=11, color=ROSE, va="center", zorder=5)

    # 底部提醒
    ax.add_patch(FancyBboxPatch(
        (0.62, 0.55), W - 1.24, 0.58, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.3, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.84, "第一条避坑：没授权工作目录就直接开干，Agent 会报「文件不存在」—— 先授权目录，再下任务",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "wb-02_工作台界面地图.png")


# ══════════════════════════════════════════════════════════════
# 03 · 四种模式对比
# ══════════════════════════════════════════════════════════════
def fig03():
    fig, ax = new_fig()
    title(ax, "第 2 章 · 模式", "四种工作模式：选错模式，任务会做偏",
          "模式决定了 AI「先问还是先做」—— 批量改文件必须用计划，纯咨询必须用仅问答")

    modes = [
        ("默认 · Agent / Craft", "直接规划并执行，交付成品文件",
         ["生成报告 / 做 PPT / 写代码", "单文件格式转换"], "适合：目标明确、一次交付", PURPLE, PURPLE_F),
        ("计划 · Plan", "先出执行方案，你确认后才动手",
         ["批量改文件 / 重构目录", "多文件统一改格式"], "适合：动作不可逆、范围大", BLUE, BLUE_L),
        ("仅问答 · Ask", "只分析回答，不执行任何操作",
         ["方案评估 / 数据口径核对", "纯咨询，不留痕"], "适合：还在想，先别动", TEAL, TEAL_L),
        ("仅阅读", "只讨论，不改任何文件",
         ["代码走查 / 材料评审"], "适合：看看就好，别动", GOLD, GOLD_F),
    ]
    x = 0.62
    w = (W - 1.24 - 0.75) / 4
    for name, behavior, points, when, ac, fl in modes:
        card(fig, ax, x, 2.9, w, 3.85, name, ["【行为】" + behavior] + ["· " + p for p in points] + ["", when],
             accent=ac, fill=fl, head_fs=13.5, body_fs=11)
        x += w + 0.25

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.72), W - 1.24, 1.6, boxstyle="round,pad=0,rounding_size=0.16",
        linewidth=1.5, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 1.95, "三个容易踩的点", fontsize=13, color=SLATE, fontweight="bold", va="center", zorder=5)
    pts = ["计划与仅问答互斥，不能同时开",
           "用完记得关掉 —— 否则后续任务会沿用上一个模式",
           "省积分的通用做法：纯咨询走仅问答，简单任务换性价比模型"]
    x = 0.95
    for p in pts:
        ax.text(x, 1.35, "· " + p, fontsize=11.5, color=GRAY, va="center", zorder=5)
        x += meas(fig, ax, "· " + p, 11.5)[0] + 0.55
    save(fig, "wb-03_四种模式对比.png")


# ══════════════════════════════════════════════════════════════
# 04 · 任务执行链路
# ══════════════════════════════════════════════════════════════
def fig04():
    fig, ax = new_fig()
    title(ax, "第 3 章 · 任务规划", "从一句话到可验收成果：执行链路与异常分支",
          "自主规划的质量上限 = 你给验收标准的精度 —— 四要件缺一不可")

    steps = [
        ("① 一句话任务", "自然语言描述目标", SLATE, SLATE_L),
        ("② 自主规划", "AI 拆解为多步、选工具", PURPLE, PURPLE_F),
        ("③ 执行", "读写授权目录、逐步校验", BLUE, BLUE_L),
        ("④ 交付", "右侧产物区 + 工作空间", TEAL, TEAL_L),
        ("⑤ 验收", "按你给的输出规则复核", GOLD, GOLD_F),
    ]
    x = 0.62
    w = (W - 1.24 - 4 * 0.42) / 5
    for name, desc, ac, fl in steps:
        ax.add_patch(FancyBboxPatch(
            (x, 4.6), w, 1.55, boxstyle="round,pad=0,rounding_size=0.16",
            linewidth=1.6, edgecolor=ac, facecolor=fl, zorder=2))
        ax.text(x + 0.26, 5.72, name, fontsize=13, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(x + 0.26, 5.05, desc, fontsize=11, color=SLATE, va="center", zorder=5)
        if x + w < W - 1.3:
            arrow(ax, x + w + 0.05, 5.37, x + w + 0.37, 5.37)
        x += w + 0.42

    # 异常分支
    ax.add_patch(FancyBboxPatch(
        (0.62, 2.25), W - 1.24, 1.75, boxstyle="round,pad=0,rounding_size=0.16",
        linewidth=1.6, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 3.62, "异常分支 —— 最关键的一条提示词", fontsize=13.5, color=ROSE,
            fontweight="bold", va="center", zorder=5)
    ax.text(0.95, 3.12,
            "「失败时保留报错原样，不要用旧内容或推测内容填充」",
            fontsize=12.5, color=ROSE, va="center", zorder=5)
    ax.text(0.95, 2.66,
            "不写这句，读不到文件时 AI 很可能用上下文里的旧内容编一份看起来正常的结果 —— 数字对不上，结论全错",
            fontsize=11.5, color=SLATE, va="center", zorder=5)

    # 四要件
    ax.text(0.62, 1.72, "高质量提示词四要件", fontsize=13.5, color=SLATE, fontweight="bold", va="center")
    x = 0.62
    for t, d, ac, fl in [("触发范围", "框定处理对象", PURPLE, PURPLE_F),
                         ("输出规则", "固定产物形态", BLUE, BLUE_L),
                         ("异常处理", "防止编造", ROSE, ROSE_L),
                         ("交付路径", "指定落盘位置", TEAL, TEAL_L)]:
        ax.add_patch(FancyBboxPatch(
            (x, 0.55), 3.4, 0.95, boxstyle="round,pad=0,rounding_size=0.14",
            linewidth=1.4, edgecolor=ac, facecolor=fl, zorder=2))
        ax.text(x + 0.24, 1.18, t, fontsize=12.5, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(x + 0.24, 0.78, d, fontsize=10.5, color=SLATE, va="center", zorder=5)
        x += 3.72
    save(fig, "wb-04_任务执行链路.png")


# ══════════════════════════════════════════════════════════════
# 05 · Skill 与连接器的分工
# ══════════════════════════════════════════════════════════════
def fig05():
    fig, ax = new_fig()
    title(ax, "第 5 / 6 章 · 能力拼装", "Skill 与连接器：一个是方法论，一个是接口",
          "缺方法装 Skill，缺通道挂连接器；都缺就先装连接器再配 Skill")

    # 左：Skill
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.3), 7.1, 5.35, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.8, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.98, 6.28, "Skill —— 方法论", fontsize=15, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    ax.text(0.98, 5.85, "回答「这件事该怎么做」", fontsize=11.5, color=GRAY, va="center", zorder=5)
    rows = [("官方精选", "腾讯 ima · 腾讯文档 PDFKit · 企业微信套件"),
            ("SkillHub", "第三方技能库，按行业 / 用途分类"),
            ("套件入口", "一组相关技能打包"),
            ("本地添加", "上传技能包"),
            ("创建技能", "用自然语言让 WorkBuddy 生成（内置 skill-creator）"),
            ("对话式安装", "「帮我找一个能把网页转成 PDF 的技能」")]
    y = 5.2
    for k, v in rows:
        ax.text(0.98, y, "· " + k, fontsize=12, color=PURPLE, fontweight="bold", va="center", zorder=5)
        ax.text(3.0, y, v, fontsize=11, color=SLATE, va="center", zorder=5)
        y -= 0.68

    # 右：连接器
    ax.add_patch(FancyBboxPatch(
        (8.28, 1.3), 7.1, 5.35, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.8, edgecolor=TEAL, facecolor="#FFFFFF", zorder=2))
    ax.text(8.64, 6.28, "连接器（MCP）—— 接口", fontsize=15, color=TEAL,
            fontweight="bold", va="center", zorder=5)
    ax.text(8.64, 5.85, "回答「够得着哪些外部系统」", fontsize=11.5, color=GRAY, va="center", zorder=5)
    conns = ["QQ 邮箱", "腾讯文档", "腾讯会议", "腾讯乐享", "ima", "腾讯网盘",
             "TAPD", "飞书", "钉钉", "企业微信"]
    x = 8.64
    y = 5.25
    for i, c in enumerate(conns):
        w = meas(fig, ax, c, 11)[0] + 0.44
        if x + w > 15.3:
            x = 8.64
            y -= 0.62
        chip(fig, ax, x, y, c, TEAL, TEAL_L, 11)
        x += w + 0.2
    ax.text(8.64, 3.05, "授权前先问三句：", fontsize=12, color=SLATE, fontweight="bold", va="center", zorder=5)
    for i, q in enumerate(["① 要访问哪个账号？", "② 能读写到什么范围？", "③ 敏感数据放不放得下？"]):
        ax.text(8.64, 2.62 - i * 0.42, q, fontsize=11, color=GRAY, va="center", zorder=5)

    # 底部对照
    ax.add_patch(FancyBboxPatch(
        (0.62, 0.42), W - 1.24, 0.66, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 0.75, "两者是互补的：Skill 决定「按什么方法做」，连接器决定「做的时候能碰到什么」—— 只装其一，任务就停在半路",
            fontsize=12, color=SLATE, va="center", zorder=5)
    save(fig, "wb-05_Skill与连接器分工.png")


# ══════════════════════════════════════════════════════════════
# 06 · 定时任务四要素 + 本地/云端
# ══════════════════════════════════════════════════════════════
def fig06():
    fig, ax = new_fig()
    title(ax, "第 7 章 · 自动化", "定时任务四要素与本地 / 云端边界",
          "自动化的风险不在「AI 做错」，而在「AI 静默地做错」")

    ax.text(0.62, 6.05, "配置四要素", fontsize=13.5, color=SLATE, fontweight="bold", va="center")
    x = 0.62
    for i, (t, d, ac, fl) in enumerate([
        ("① 名称", "在列表里一眼认出来", PURPLE, PURPLE_F),
        ("② 提示词", "复用四要件写法", BLUE, BLUE_L),
        ("③ 重复规则", "间隔 / 单次 / 每天 / 每周 / 每双周 / 每月 / 每年", TEAL, TEAL_L),
        ("④ 工作空间与权限", "读哪些目录、能不能写", GOLD, GOLD_F)]):
        ax.add_patch(FancyBboxPatch(
            (x, 4.55), 3.4, 1.2, boxstyle="round,pad=0,rounding_size=0.15",
            linewidth=1.5, edgecolor=ac, facecolor=fl, zorder=2))
        ax.text(x + 0.22, 5.42, t, fontsize=12.5, color=ac, fontweight="bold", va="center", zorder=5)
        words = d
        if len(words) > 22:
            words = words[:22] + "\n" + words[22:]
        ax.text(x + 0.22, 4.95, words, fontsize=10.5, color=SLATE, va="center", zorder=5, linespacing=1.4)
        if i < 3:
            arrow(ax, x + 3.45, 5.15, x + 3.72, 5.15)
        x += 3.72

    # 本地 vs 云端
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.55), 7.1, 2.7, boxstyle="round,pad=0,rounding_size=0.16",
        linewidth=1.6, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 3.9, "本地任务", fontsize=13.5, color=PURPLE, fontweight="bold", va="center", zorder=5)
    for i, t in enumerate(["✅ 能读本机文件", "❌ 电脑离线就中断",
                           "⚠️ 长任务需打开防休眠开关", "⚠️ 工作空间只放可牺牲的副本"]):
        ax.text(0.95, 3.45 - i * 0.46, "· " + t, fontsize=11.5, color=SLATE, va="center", zorder=5)

    ax.add_patch(FancyBboxPatch(
        (8.28, 1.55), 7.1, 2.7, boxstyle="round,pad=0,rounding_size=0.16",
        linewidth=1.6, edgecolor=TEAL, facecolor="#FFFFFF", zorder=2))
    ax.text(8.61, 3.9, "云端任务", fontsize=13.5, color=TEAL, fontweight="bold", va="center", zorder=5)
    for i, t in enumerate(["✅ 电脑离线照常跑", "❌ 读不到本机文件",
                           "⚠️ 提示词里不能出现本地路径", "✅ 可推送到企业微信"]):
        ax.text(8.61, 3.45 - i * 0.46, "· " + t, fontsize=11.5, color=SLATE, va="center", zorder=5)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.42), W - 1.24, 0.82, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.83,
            "官方要求：同一任务的多个执行日期写在一条规则里，不要拆成多个任务；先点「立即运行」试跑，确认结果后再提高频率",
            fontsize=11.5, color=ROSE, va="center", zorder=5)
    save(fig, "wb-06_定时任务四要素.png")


# ══════════════════════════════════════════════════════════════
# 07 · 企业级三层安全 + WMA
# ══════════════════════════════════════════════════════════════
def fig07():
    fig, ax = new_fig()
    title(ax, "第 8 章 · 企业落地", "企业级能力：行为可控 · 过程可溯 · 数据可管",
          "分水岭不是「给员工发个 AI 工具」，而是「把一条完整流程交给智能体」")

    layers = [
        ("行为可控", "权限开关 · 模式限制 · Skill 白名单 —— 能限制它能做什么",
         ["工作空间按敏感度分区", "连接器按最小权限授权"], PURPLE, PURPLE_F),
        ("过程可溯", "每一步执行有记录，事后能复盘它为什么这么做",
         ["可观测中心：成功率 / 失败分布", "人工介入率 · 产物实际使用比例"], BLUE, BLUE_L),
        ("数据可管", "哪些目录可读、哪些数据可出域，由企业自己定",
         ["敏感数据不进未授权目录", "托管智能体：账号 / 额度 / 审计统一纳管"], TEAL, TEAL_L),
    ]
    x = 0.62
    w = (W - 1.24 - 0.6) / 3
    for name, desc, points, ac, fl in layers:
        card(fig, ax, x, 3.05, w, 3.0, name, [desc] + ["· " + p for p in points],
             accent=ac, fill=fl, head_fs=15, body_fs=11)
        x += w + 0.3

    # 推进路径
    ax.text(0.62, 2.55, "从试点到数字员工：每一步都要有可量化的验收指标",
            fontsize=13, color=SLATE, fontweight="bold", va="center")
    stages = [("试点", "1–2 个个人高频任务", "单次耗时下降 · 人工复核通过率", PURPLE),
              ("复制", "扩到同岗位全量", "任务量 / 人力 · 返工率", BLUE),
              ("数字员工", "独立承接一条流程", "端到端完成率 · 异常升级率", TEAL)]
    x = 0.62
    w = (W - 1.24 - 0.6) / 3
    for i, (name, scope, metric, ac) in enumerate(stages):
        ax.add_patch(FancyBboxPatch(
            (x, 0.52), w, 1.62, boxstyle="round,pad=0,rounding_size=0.15",
            linewidth=1.5, edgecolor=ac, facecolor="#FFFFFF", zorder=2))
        ax.text(x + 0.24, 1.85, name, fontsize=13.5, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(x + 0.24, 1.42, scope, fontsize=11, color=SLATE, va="center", zorder=5)
        ax.text(x + 0.24, 1.02, "验收：" + metric, fontsize=10.5, color=GRAY, va="center", zorder=5)
        if i < 2:
            arrow(ax, x + w + 0.04, 1.33, x + w + 0.26, 1.33)
        x += w + 0.3
    save(fig, "wb-07_企业级三层安全.png")


# ══════════════════════════════════════════════════════════════
# 08 · 四大实战场景闭环
# ══════════════════════════════════════════════════════════════
def fig08():
    fig, ax = new_fig()
    title(ax, "第 9 章 · 实战", "四大场景的同一套骨架：输入 → 处理 → 产物 → 验收",
          "四个场景共用同一套拼装方式：连接器给接口 · 资料库给知识 · Skill 给方法 · 定时任务给节奏")

    scenes = [
        ("周报汇报自动化", "每周五 17:00 汇总", "Skill：周报口径", "out/周报-YYYY-Www.md", "出稿耗时 / 口径错误数", PURPLE, PURPLE_F),
        ("售前方案", "客户资料 + 历史方案", "Skill：方案结构", "先大纲后成品", "初稿可用度 / 单方案耗时", BLUE, BLUE_L),
        ("招聘初筛", "简历 @ 引用", "Skill：评分维度", "结构化表格 + 理由", "初筛耗时 / 理由可追溯率", TEAL, TEAL_L),
        ("经营分析", "多源数据 + 口径文件", "核对与结论分两轮", "分析初稿", "对账通过率 / 结论被推翻率", GOLD, GOLD_F),
    ]
    x = 0.62
    w = (W - 1.24 - 0.75) / 4
    for name, inp, skill, out, metric, ac, fl in scenes:
        ax.add_patch(FancyBboxPatch(
            (x, 2.35), w, 4.0, boxstyle="round,pad=0,rounding_size=0.17",
            linewidth=1.7, edgecolor=ac, facecolor="#FFFFFF", zorder=2))
        ax.add_patch(FancyBboxPatch(
            (x, 5.73), w, 0.62, boxstyle="round,pad=0,rounding_size=0",
            linewidth=0, facecolor=fl, zorder=3))
        ax.add_patch(FancyBboxPatch(
            (x, 5.73), 0.1, 0.62, boxstyle="square,pad=0", linewidth=0,
            facecolor=ac, zorder=4))
        ax.text(x + 0.28, 6.04, name, fontsize=13.5, color=ac, fontweight="bold",
                va="center", zorder=5)
        yy = 5.2
        for lab, val in [("输入", inp), ("方法", skill), ("产物", out), ("验收", metric)]:
            ax.text(x + 0.28, yy, lab, fontsize=10.5, color=GRAY, va="center", zorder=5)
            _, lh = meas(fig, ax, val, 11.5)
            ax.text(x + 1.05, yy, val, fontsize=11.5, color=SLATE, va="center", zorder=5)
            yy -= 0.82
        x += w + 0.25

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.62), W - 1.24, 1.32, boxstyle="round,pad=0,rounding_size=0.16",
        linewidth=1.5, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 1.6, "三个必须守住的红线", fontsize=13, color=SLATE, fontweight="bold", va="center", zorder=5)
    reds = ["① 报价与承诺类内容必须人工终审 —— AI 可以起草，不能拍板",
            "② 简历含个人信息：授权范围与留存周期要写清楚，评分维度事先书面固定",
            "③ 数据分析必须先定口径文件，核对与出结论分成两轮 —— 混在一起模型会用结论带偏数据"]
    x = 0.95
    for p in reds:
        ax.text(x, 1.12, p, fontsize=11, color=GRAY, va="center", zorder=5)
        x += meas(fig, ax, p, 11)[0] + 0.5
    save(fig, "wb-08_四大实战场景.png")


# ══════════════════════════════════════════════════════════════
# 09 · 多模态交付：交付物类型与复核清单
# ══════════════════════════════════════════════════════════════
def fig09():
    fig, ax = new_fig()
    title(ax, "第 4 章 · 多模态交付", "能交付什么，以及交付前要复核什么",
          "AI 交付的是文件，不是承诺 —— 可交付性 = 能打开 + 可核对 + 可追溯 + 路径可预期")

    types = [
        ("文档", "方案 · 纪要 · 报告 · 说明", "结论是否成立、引用是否准确", PURPLE, PURPLE_F),
        ("表格", "汇总表 · 对账表 · 清单", "数据口径、合计是否闭合", BLUE, BLUE_L),
        ("PPT", "汇报稿 · 方案 deck", "每页一个结论、结构逻辑", TEAL, TEAL_L),
        ("深度研究", "带出处的调研报告", "来源是否可追溯", GOLD, GOLD_F),
        ("邮件", "周报 · 通知", "收件人、口径、是否越权", ROSE, ROSE_L),
    ]
    x = 0.62
    w = (W - 1.24 - 4 * 0.24) / 5
    for name, what, check, ac, fl in types:
        ax.add_patch(FancyBboxPatch(
            (x, 3.35), w, 2.6, boxstyle="round,pad=0,rounding_size=0.16",
            linewidth=1.6, edgecolor=ac, facecolor="#FFFFFF", zorder=2))
        ax.add_patch(FancyBboxPatch(
            (x, 5.33), w, 0.62, boxstyle="round,pad=0,rounding_size=0",
            linewidth=0, facecolor=fl, zorder=3))
        ax.add_patch(FancyBboxPatch(
            (x, 5.33), 0.1, 0.62, boxstyle="square,pad=0", linewidth=0,
            facecolor=ac, zorder=4))
        ax.text(x + 0.26, 5.64, name, fontsize=13.5, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.26, 4.92, what, fontsize=11, color=SLATE, va="center", zorder=5)
        ax.text(x + 0.26, 4.32, "复核重点", fontsize=10.5, color=GRAY, va="center", zorder=5)
        ax.text(x + 0.26, 3.95, check, fontsize=10.5, color=SLATE, va="center", zorder=5)
        x += w + 0.24

    ax.text(0.62, 2.55, "交付前复核清单", fontsize=13.5, color=SLATE, fontweight="bold", va="center")
    checks = ["数字与源数据对得上吗", "数据口径与说明文件一致吗",
              "有没有编造的引用或来源", "有没有覆盖源文件",
              "产出落到预期路径了吗", "编号 / 单位 / 时区符合规范吗"]
    x = 0.62
    for i, c in enumerate(checks):
        ax.add_patch(FancyBboxPatch(
            (x, 1.25), 2.42, 0.95, boxstyle="round,pad=0,rounding_size=0.14",
            linewidth=1.4, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
        ax.text(x + 0.2, 1.95, "□", fontsize=13, color=PURPLE, va="center", zorder=5)
        ax.text(x + 0.55, 1.72, c, fontsize=10.5, color=SLATE, va="center", zorder=5)
        x += 2.56

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.5), W - 1.24, 0.58, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.79,
            "三条硬规矩：另存为新文件（不要覆盖源文件）· 先要大纲再要成品 · 表格类任务先确认口径",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "wb-09_交付物与复核清单.png")


if __name__ == "__main__":
    os.makedirs(IMG, exist_ok=True)
    for fn in (fig01, fig02, fig03, fig04, fig05, fig06, fig07, fig08, fig09):
        fn()
    print("✅ 8 张 WorkBuddy 配图生成完毕 →", IMG)
