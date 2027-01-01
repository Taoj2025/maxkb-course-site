"""
生成「OpenClaw 实战」专题课的配图（9 张）。

风格对齐既有专题配图（scripts/make-workbuddy-diagrams.py）：
浅底 #FBFAFF、紫色标题、圆角卡片 + 细箭头、Microsoft YaHei。

内容依据 OpenClaw 官方仓库（github.com/openclaw/openclaw，MIT）与官方文档
docs.openclaw.ai 核对：Gateway / 会话 / 工具 / 事件 / 渠道 / Skills / Plugins /
工作区文件 / 定时任务 / 安全模型。

跑法：
    python scripts/make-openclaw-diagrams.py

输出：assets/images/oc-01_ ~ oc-09_ 共 9 张 PNG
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
    ax.text(0.62, H - 0.55, kicker, fontsize=13, color=PURPLE, va="top", fontweight="bold")
    ax.text(0.62, H - 1.02, main, fontsize=27, color=SLATE, va="top", fontweight="bold")
    if sub:
        ax.text(0.62, H - 1.72, sub, fontsize=13.5, color=GRAY, va="top")
    ax.plot([0.62, W - 0.62], [H - 2.12, H - 2.12], color="#E4E1F2", lw=1.6)


def card(fig, ax, x, y, w, h, head, lines, accent=PURPLE, fill=PURPLE_F,
         head_fs=15, body_fs=11.5, icon=None, radius=0.16):
    ax.add_patch(FancyBboxPatch(
        (x, y), w, h, boxstyle=f"round,pad=0,rounding_size={radius}",
        linewidth=1.6, edgecolor=accent, facecolor="#FFFFFF", zorder=2))
    ax.add_patch(FancyBboxPatch(
        (x, y + h - 0.62), w, 0.62,
        boxstyle="round,pad=0,rounding_size=0", linewidth=0, facecolor=fill, zorder=3))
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
# 01 · 架构全景：Gateway 为中心
# ══════════════════════════════════════════════════════════════
def fig01():
    fig, ax = new_fig()
    title(ax, "第 1 章 · 认知", "OpenClaw 架构全景：一切围绕本地 Gateway 转",
          "「可信网关 + 不可信执行 + 策略由代码执行」—— 这条架构主张决定了后面所有安全设计")

    # 渠道（左侧）
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.15), 3.5, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=BLUE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.92, 6.42, "渠道 Channels", fontsize=13.5, color=BLUE,
            fontweight="bold", va="center", zorder=5)
    chans = ["WhatsApp", "Telegram", "Slack", "Discord", "飞书 / 钉钉 / QQ",
             "iMessage / Signal", "微信 / 企业微信", "WebChat（控制台）"]
    y = 5.78
    for c in chans:
        ax.text(0.95, y, "· " + c, fontsize=11.5, color=SLATE, va="center", zorder=5)
        y -= 0.62
    ax.text(0.92, 1.45, "入站消息一律视为不可信输入", fontsize=11, color=ROSE,
            fontweight="bold", va="center", zorder=5)

    # Gateway（中间）
    ax.add_patch(FancyBboxPatch(
        (4.7, 1.15), 6.3, 5.6, boxstyle="round,pad=0,rounding_size=0.2",
        linewidth=2.2, edgecolor=PURPLE, facecolor=PURPLE_F, zorder=2))
    ax.text(5.0, 6.42, "Gateway（本地控制平面）", fontsize=14, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    gw = [("会话 Sessions", "谁在跟谁聊，状态在哪", PURPLE),
          ("工具 Tools", "模型能调用什么", BLUE),
          ("事件 Events", "流式回传、进度、心跳", TEAL),
          ("策略 Policy", "审批、限流、审计", ROSE)]
    y = 5.5
    for name, desc, ac in gw:
        ax.add_patch(FancyBboxPatch(
            (5.0, y - 0.46), 5.7, 0.92, boxstyle="round,pad=0,rounding_size=0.12",
            linewidth=1.4, edgecolor=ac, facecolor="#FFFFFF", zorder=3))
        ax.text(5.22, y, name, fontsize=12, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(7.15, y, desc, fontsize=10.5, color=GRAY, va="center", zorder=5)
        y -= 1.12

    # 右侧：客户端 + 能力
    ax.add_patch(FancyBboxPatch(
        (11.58, 1.15), 3.8, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=TEAL, facecolor="#FFFFFF", zorder=2))
    ax.text(11.88, 6.42, "客户端与能力", fontsize=13.5, color=TEAL,
            fontweight="bold", va="center", zorder=5)
    rights = [("Control UI", "浏览器里开箱调试", TEAL),
              ("CLI / TUI", "openclaw 命令行", TEAL),
              ("Skills", "教它用工具的说明书", PURPLE),
              ("Plugins", "接入新模型与渠道", BLUE),
              ("Nodes", "手机 / 桌面端能力", GOLD)]
    y = 5.72
    for name, desc, ac in rights:
        ax.text(11.9, y, name, fontsize=12, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(11.9, y - 0.44, desc, fontsize=10.5, color=GRAY, va="center", zorder=5)
        y -= 1.08

    arrow(ax, 4.12, 3.9, 4.7, 3.9, color=BLUE)
    ax.text(4.41, 4.12, "接入", fontsize=10.5, color=BLUE, ha="center", zorder=5)
    arrow(ax, 11.0, 3.9, 11.58, 3.9, color=TEAL)
    ax.text(11.29, 4.12, "连接", fontsize=10.5, color=TEAL, ha="center", zorder=5)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "状态、记忆、凭据都留在你自己的机器上 —— 这是「自己的数据」与「换模型不动别的」两句承诺的落点",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "oc-01_架构全景.png")


# ══════════════════════════════════════════════════════════════
# 02 · 安装与初始化
# ══════════════════════════════════════════════════════════════
def fig02():
    fig, ax = new_fig()
    title(ax, "第 2 章 · 上手", "三条安装路径 + 一次向导，四步跑通",
          "Windows / macOS / Linux 各有官方安装脚本；装完跑 onboard，剩下的交给向导")

    paths = [
        ("① 官方脚本", "macOS / Linux / WSL2", ["curl -fsSL https://openclaw.ai/install.sh | bash",
                                          "自动准备 Node 运行时",
                                          "装完自动进入引导向导"], PURPLE, PURPLE_F),
        ("② PowerShell", "Windows", ["iwr -useb https://openclaw.ai/install.ps1 | iex",
                                 "同样自动拉起向导",
                                 "企业环境注意执行策略"], BLUE, BLUE_L),
        ("③ npm 包", "已装 Node 的机器", ["npm install -g openclaw@latest --allow-scripts=openclaw",
                                     "npm 12 / 11.16+ 需加该参数",
                                     "Node 24.24.0+ / 26.15.1+ 更稳"], TEAL, TEAL_L),
    ]
    x = 0.62
    w = (14.76 - 2 * 0.3) / 3
    for name, sub, lines, ac, fl in paths:
        card(fig, ax, x, 3.0, w, 3.7, name, [sub] + lines, accent=ac, fill=fl, head_fs=14.5)
        x += w + 0.3

    # 初始化四步
    ax.text(0.62, 2.62, "装完必做的四步", fontsize=13.5, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    steps = [("openclaw onboard\n--install-daemon", "跑向导：验证模型访问\n建工作区、配 Gateway", PURPLE),
             ("openclaw\ngateway status", "确认 Gateway 进程活着\n端口与鉴权对不对", BLUE),
             ("openclaw\ndashboard", "打开控制台\n发一条消息验证链路", TEAL),
             ("openclaw doctor", "体检：依赖、权限、\n渠道连通性一次扫完", GOLD)]
    x = 0.62
    for cmd, desc, ac in steps:
        ax.add_patch(FancyBboxPatch(
            (x, 0.95), 3.4, 1.35, boxstyle="round,pad=0,rounding_size=0.14",
            linewidth=1.5, edgecolor=ac, facecolor="#FFFFFF", zorder=2))
        ax.text(x + 0.24, 1.98, cmd, fontsize=11.5, color=ac, fontweight="bold",
                va="center", zorder=5, linespacing=1.4)
        ax.text(x + 0.24, 1.32, desc, fontsize=10.5, color=GRAY, va="center",
                zorder=5, linespacing=1.5)
        x += 3.79

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.5, boxstyle="round,pad=0,rounding_size=0.12",
        linewidth=1.3, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.53,
            "先把 Gateway 跑通，再接渠道 —— 反过来做会把「渠道没回消息」和「模型没配好」两个问题搅在一起",
            fontsize=11.5, color=ROSE, va="center", zorder=5)
    save(fig, "oc-02_安装与初始化.png")


# ══════════════════════════════════════════════════════════════
# 03 · 配置与模型
# ══════════════════════════════════════════════════════════════
def fig03():
    fig, ax = new_fig()
    title(ax, "第 3 章 · 配置", "openclaw.json：一份配置管住全部",
          "所有配置集中在状态目录的一份 JSON 里 —— 版本、备份、迁移都围绕它")

    # 配置分区
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.15), 7.4, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 6.42, "配置分区（~/.openclaw/openclaw.json）", fontsize=13.5,
            color=SLATE, fontweight="bold", va="center", zorder=5)
    sections = [("agents", "智能体列表与默认行为", PURPLE),
                ("gateway", "端口、鉴权模式、对外暴露方式", ROSE),
                ("channels", "各消息渠道的账号与规则", BLUE),
                ("models", "提供方、模型选择、密钥", TEAL),
                ("tools / skills / plugins", "工具档位、技能安装、插件白名单", GOLD),
                ("browser", "浏览器自动化与 SSRF 策略", GRAY)]
    y = 5.78
    for name, desc, ac in sections:
        ax.add_patch(FancyBboxPatch(
            (0.95, y - 0.36), 1.95, 0.72, boxstyle="round,pad=0,rounding_size=0.1",
            linewidth=1.3, edgecolor=ac, facecolor="#FAFAFC", zorder=3))
        ax.text(1.92, y, name, fontsize=10.5, color=ac, fontweight="bold",
                ha="center", va="center", zorder=5)
        ax.text(3.1, y, desc, fontsize=11, color=SLATE, va="center", zorder=5)
        y -= 0.92

    # 模型提供方
    ax.add_patch(FancyBboxPatch(
        (8.35, 1.15), 7.03, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(8.68, 6.42, "模型与鉴权", fontsize=13.5, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    ax.text(8.68, 5.85, "宿主的 Claude / Codex 等 agent harness 与本地模型",
            fontsize=11, color=SLATE, va="center", zorder=5)
    ax.text(8.68, 5.45, "都是插件 —— 换模型不用改别的配置",
            fontsize=11, color=GRAY, va="center", zorder=5)
    models = [("云端 API", "最省事，按量付费，密钥在环境变量", BLUE),
              ("本地模型", "数据不出机器，显存与量化自己扛", TEAL),
              ("混合路由", "简单问题本地，复杂问题走云端", PURPLE)]
    y = 4.85
    for name, desc, ac in models:
        ax.add_patch(FancyBboxPatch(
            (8.68, y - 0.38), 6.4, 0.78, boxstyle="round,pad=0,rounding_size=0.12",
            linewidth=1.4, edgecolor=ac, facecolor="#FAFAFC", zorder=3))
        ax.text(8.9, y, name, fontsize=11.5, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(10.55, y, desc, fontsize=10.5, color=SLATE, va="center", zorder=5)
        y -= 1.0

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "改配置前先备份：openclaw 备份与 openclaw config 是两条命令，改坏了能退回去",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "oc-03_配置与模型.png")


# ══════════════════════════════════════════════════════════════
# 04 · 渠道接入与配对
# ══════════════════════════════════════════════════════════════
def fig04():
    fig, ax = new_fig()
    title(ax, "第 4 章 · 渠道", "接入渠道与配对：陌生人消息默认进不来",
          "渠道多不代表门槛低 —— 未配对的发送者会被挡在门外")

    # 渠道矩阵
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.15), 8.6, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=BLUE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 6.42, "常见渠道与接入要点", fontsize=13.5, color=BLUE,
            fontweight="bold", va="center", zorder=5)
    rows = [("微信 / 企业微信", "个人号风控强，走官方通道", "配对 + 回调地址"),
            ("飞书 / 钉钉 / QQ", "机器人应用模式，事件回调", "机器人凭证 + 事件订阅"),
            ("Telegram / Discord", "海外最省事，Bot Token 即可", "配对码 + 白名单"),
            ("Slack / Teams", "工作场景，需要 OAuth 授权", "OAuth + 频道白名单"),
            ("iMessage / Signal", "本地桥接，设备在线才行", "本机守护进程")]
    y = 5.75
    for name, desc, need in rows:
        ax.text(0.95, y, name, fontsize=11.5, color=SLATE, fontweight="bold", va="center", zorder=5)
        ax.text(3.5, y, desc, fontsize=11, color=GRAY, va="center", zorder=5)
        ax.text(7.0, y, need, fontsize=10.5, color=TEAL, va="center", zorder=5)
        y -= 0.85

    # 配对流程
    ax.add_patch(FancyBboxPatch(
        (9.55, 1.15), 5.83, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=ROSE, facecolor="#FFFFFF", zorder=2))
    ax.text(9.88, 6.42, "配对流程", fontsize=13.5, color=ROSE,
            fontweight="bold", va="center", zorder=5)
    flow = [("陌生人发消息", "网关生成配对码", PURPLE),
            ("你确认身份", "openclaw pairing approve <渠道> <码>", ROSE),
            ("写入白名单", "此后该发送者才被当作可信", TEAL),
            ("随时可撤销", "撤销后立即失效并留审计", BLUE)]
    y = 5.65
    for i, (name, desc, ac) in enumerate(flow):
        ax.add_patch(FancyBboxPatch(
            (9.88, y - 0.44), 5.2, 0.9, boxstyle="round,pad=0,rounding_size=0.12",
            linewidth=1.4, edgecolor=ac, facecolor="#FAFAFC", zorder=3))
        ax.text(10.1, y + 0.13, name, fontsize=11.5, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(10.1, y - 0.22, desc, fontsize=10.5, color=GRAY, va="center", zorder=5)
        if i < 3:
            arrow(ax, 12.48, y - 0.48, 12.48, y - 0.78)
        y -= 1.05

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "群聊里也要分人：文档里的「渠道路由」说明同一条消息该给谁看 —— 别默认所有人可见",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "oc-04_渠道接入与配对.png")


# ══════════════════════════════════════════════════════════════
# 05 · Skills 体系
# ══════════════════════════════════════════════════════════════
def fig05():
    fig, ax = new_fig()
    title(ax, "第 5 章 · Skills", "Skill 是教它「怎么用工具」的说明书",
          "一个目录 + 一个 SKILL.md：YAML 头写清何时用，正文写清怎么做")

    # SKILL.md 结构
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.15), 6.6, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 6.42, "SKILL.md 的两段结构", fontsize=13.5, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    ax.add_patch(FancyBboxPatch(
        (0.95, 4.6), 5.95, 1.35, boxstyle="round,pad=0,rounding_size=0.1",
        linewidth=1.4, edgecolor=BLUE, facecolor=BLUE_L, zorder=3))
    ax.text(1.2, 5.7, "YAML frontmatter（头）", fontsize=12, color=BLUE,
            fontweight="bold", va="center", zorder=5)
    ax.text(1.2, 5.28, "name / 描述 / 何时触发 / 允许谁用", fontsize=11, color=SLATE,
            va="center", zorder=5)
    ax.text(1.2, 4.92, "描述写得越具体，模型越知道该在什么时候用它", fontsize=10.5,
            color=GRAY, va="center", zorder=5)
    ax.add_patch(FancyBboxPatch(
        (0.95, 2.95), 5.95, 1.35, boxstyle="round,pad=0,rounding_size=0.1",
        linewidth=1.4, edgecolor=TEAL, facecolor=TEAL_L, zorder=3))
    ax.text(1.2, 4.05, "Markdown 正文（体）", fontsize=12, color=TEAL,
            fontweight="bold", va="center", zorder=5)
    ax.text(1.2, 3.63, "步骤 · 命令 · 脚本 · 注意事项", fontsize=11, color=SLATE,
            va="center", zorder=5)
    ax.text(1.2, 3.27, "写得越像同事交接文档，模型越少走弯路", fontsize=10.5,
            color=GRAY, va="center", zorder=5)
    ax.text(1.2, 2.35, "目录结构：<skills 目录>/<技能名>/SKILL.md\n可带脚本与参考文件，子目录最深 6 层",
            fontsize=10.5, color=GRAY, va="center", zorder=5, linespacing=1.5)

    # 加载优先级
    ax.add_patch(FancyBboxPatch(
        (7.55, 1.15), 7.83, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(7.88, 6.42, "同名技能谁说了算：加载优先级", fontsize=13.5, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    pri = [("1", "工作区 skills/", "只给这个智能体看", PURPLE),
           ("2", "项目 .agents/skills/", "该项目里的智能体", BLUE),
           ("3", "个人 ~/.agents/skills/", "默认状态目录的智能体", TEAL),
           ("4", "托管 / 本地 skills/", "同状态目录全部智能体", GOLD),
           ("5", "Workshop 技能", "智能体自己学到的", ROSE),
           ("6", "安装包自带技能", "随安装分发", GRAY),
           ("7", "额外目录 + 插件技能", "配置里指定才加载", "#94A3B8")]
    y = 5.85
    for num, path, who, ac in pri:
        ax.text(7.9, y, num, fontsize=12, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(8.35, y, path, fontsize=11.5, color=SLATE, fontweight="bold",
                va="center", zorder=5)
        ax.text(11.6, y, who, fontsize=10.5, color=GRAY, va="center", zorder=5)
        y -= 0.78

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "改名之前先查重：同名技能只认优先级最高的那一份 —— 别人改了工作区技能，你这边「没生效」就是这么来的",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "oc-05_Skills体系.png")


# ══════════════════════════════════════════════════════════════
# 06 · 插件与钩子
# ══════════════════════════════════════════════════════════════
def fig06():
    fig, ax = new_fig()
    title(ax, "第 6 章 · 扩展", "插件与钩子：不动核心也能扩能力",
          "新模型、新渠道、新工具优先做成插件；需要拦截时机，才用钩子")

    # 插件结构
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.15), 7.4, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=BLUE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 6.42, "插件能做什么", fontsize=13.5, color=BLUE,
            fontweight="bold", va="center", zorder=5)
    caps = [("模型后端", "把新模型接进来（云端 / 本地）", TEAL),
            ("渠道", "新增一种消息平台", BLUE),
            ("工具", "让模型能调用新的动作", PURPLE),
            ("后台能力", "记忆、检索、日程等插件化", GOLD)]
    y = 5.7
    for name, desc, ac in caps:
        ax.add_patch(FancyBboxPatch(
            (0.95, y - 0.42), 6.75, 0.86, boxstyle="round,pad=0,rounding_size=0.12",
            linewidth=1.4, edgecolor=ac, facecolor="#FAFAFC", zorder=3))
        ax.text(1.2, y, name, fontsize=12, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(2.85, y, desc, fontsize=11, color=SLATE, va="center", zorder=5)
        y -= 1.05
    ax.text(0.95, 1.55, "插件通过 SDK 写，装在配置白名单里；\n社区插件在 ClawHub 上互相分享",
            fontsize=11, color=GRAY, va="center", zorder=5, linespacing=1.6)

    # 钩子
    ax.add_patch(FancyBboxPatch(
        (8.35, 1.15), 7.03, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=ROSE, facecolor="#FFFFFF", zorder=2))
    ax.text(8.68, 6.42, "钩子：卡在流程的关键节点上", fontsize=13.5, color=ROSE,
            fontweight="bold", va="center", zorder=5)
    hooks = [("消息进入时", "改写 / 拦截 / 标记入站消息", PURPLE),
             ("调用工具前", "审批危险动作、加二次确认", ROSE),
             ("回复发出前", "脱敏、加水印、留痕", BLUE),
             ("会话结束时", "归档、摘要、写记忆", TEAL)]
    y = 5.7
    for name, desc, ac in hooks:
        ax.add_patch(FancyBboxPatch(
            (8.68, y - 0.42), 6.4, 0.86, boxstyle="round,pad=0,rounding_size=0.12",
            linewidth=1.4, edgecolor=ac, facecolor="#FAFAFC", zorder=3))
        ax.text(8.92, y, name, fontsize=12, color=ac, fontweight="bold", va="center", zorder=5)
        ax.text(10.6, y, desc, fontsize=11, color=SLATE, va="center", zorder=5)
        y -= 1.05

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "先用 Skill 教它怎么做，不行再写插件加能力 —— 插件要维护，Skill 改一行就生效",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "oc-06_插件与钩子.png")


# ══════════════════════════════════════════════════════════════
# 07 · 工作区与记忆
# ══════════════════════════════════════════════════════════════
def fig07():
    fig, ax = new_fig()
    title(ax, "第 7 章 · 工作区", "工作区与记忆：把「它是谁」写成文件",
          "身份、语气、长期记忆、用户偏好 —— 全部是可版本管理的纯文本")

    # 工作区文件
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.15), 7.4, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 6.42, "工作区里的几个关键文件", fontsize=13.5, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    files = [("SOUL.md", "它是谁：性格、语气、底线", PURPLE),
             ("AGENTS.md", "怎么干活：规矩与默认做法", BLUE),
             ("TOOLS.md", "手上有啥：工具与本地环境说明", TEAL),
             ("MEMORY.md", "长期记忆：值得记住的结论", GOLD),
             ("USER.md", "服务谁：用户偏好与背景", ROSE),
             ("HEARTBEAT.md", "心跳：定时该检查什么", GRAY)]
    y = 5.75
    for name, desc, ac in files:
        ax.add_patch(FancyBboxPatch(
            (0.95, y - 0.4), 6.75, 0.82, boxstyle="round,pad=0,rounding_size=0.12",
            linewidth=1.4, edgecolor=ac, facecolor="#FAFAFC", zorder=3))
        ax.text(1.2, y, name, fontsize=11.5, color=ac, fontweight="bold",
                va="center", zorder=5, family="monospace")
        ax.text(3.35, y, desc, fontsize=11, color=SLATE, va="center", zorder=5)
        y -= 0.92

    # 记忆分层
    ax.add_patch(FancyBboxPatch(
        (8.35, 1.15), 7.03, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=TEAL, facecolor="#FFFFFF", zorder=2))
    ax.text(8.68, 6.42, "记忆的三层：越贵越少放", fontsize=13.5, color=TEAL,
            fontweight="bold", va="center", zorder=5)
    mem = [("会话内", "当前对话上下文", "最便宜", "关掉就没了"),
           ("状态目录", "记忆库 / 向量库插件", "中等", "跨会话可用"),
           ("长期文件", "MEMORY.md 这类纯文本", "最省心", "可版本管理、可审阅")]
    y = 5.6
    for name, desc, cost, note in mem:
        ax.add_patch(FancyBboxPatch(
            (8.68, y - 0.5), 6.4, 1.02, boxstyle="round,pad=0,rounding_size=0.12",
            linewidth=1.4, edgecolor=TEAL, facecolor=TEAL_L, zorder=3))
        ax.text(8.9, y + 0.16, name, fontsize=12, color=TEAL, fontweight="bold",
                va="center", zorder=5)
        ax.text(8.9, y - 0.24, desc, fontsize=10.5, color=SLATE, va="center", zorder=5)
        ax.text(12.6, y + 0.16, cost, fontsize=10.5, color=SLATE, va="center", zorder=5)
        ax.text(12.6, y - 0.24, note, fontsize=10, color=GRAY, va="center", zorder=5)
        y -= 1.2

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "记忆要有淘汰机制：写进去的每条结论都该有出处与日期，否则半年后没人敢信它",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "oc-07_工作区与记忆.png")


# ══════════════════════════════════════════════════════════════
# 08 · 自动化与子智能体
# ══════════════════════════════════════════════════════════════
def fig08():
    fig, ax = new_fig()
    title(ax, "第 8 章 · 自动化", "定时任务、子智能体与多人共享",
          "从「你问我答」到「它自己开工」—— 这三件事决定了它是工具还是同事")

    # 定时任务
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.15), 4.75, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=PURPLE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.92, 6.42, "定时任务", fontsize=13.5, color=PURPLE,
            fontweight="bold", va="center", zorder=5)
    ax.text(0.92, 5.88, "openclaw cron", fontsize=11.5, color=PURPLE_L,
            fontweight="bold", va="center", zorder=5, family="monospace")
    for i, t in enumerate(["每天早上抓行业资讯 → 汇总成简报",
                           "每小时同步一次待办清单",
                           "每周把项目进展整理成一页纸"]):
        ax.text(0.92, 5.4 - i * 0.62, "· " + t, fontsize=11, color=SLATE,
                va="center", zorder=5)
    ax.text(0.92, 3.3, "要点", fontsize=12, color=PURPLE, fontweight="bold",
            va="center", zorder=5)
    for i, t in enumerate(["同一条规则的多个日期写在一行，别拆成多条",
                           "先「立即运行」试跑一遍，再提高频率",
                           "任务失败要有人知道 —— 别让它静默死掉"]):
        ax.text(0.92, 2.88 - i * 0.62, "· " + t, fontsize=10.5, color=GRAY,
                va="center", zorder=5)

    # 子智能体
    ax.add_patch(FancyBboxPatch(
        (5.75, 1.15), 4.75, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=TEAL, facecolor="#FFFFFF", zorder=2))
    ax.text(6.05, 6.42, "子智能体", fontsize=13.5, color=TEAL,
            fontweight="bold", va="center", zorder=5)
    ax.text(6.05, 5.88, "把一件事拆给专门的人去做", fontsize=11.5, color=GRAY,
            va="center", zorder=5)
    for i, (name, desc) in enumerate([("主智能体", "拆任务、验收结果"),
                                      ("检索子代理", "只管找资料，不下结论"),
                                      ("执行子代理", "只管动手，改文件、发消息")]):
        ax.add_patch(FancyBboxPatch(
            (6.05, 5.05 - i * 1.05), 4.15, 0.88, boxstyle="round,pad=0,rounding_size=0.12",
            linewidth=1.4, edgecolor=TEAL, facecolor=TEAL_L, zorder=3))
        ax.text(6.28, 5.49 - i * 1.05, name, fontsize=11.5, color=TEAL,
                fontweight="bold", va="center", zorder=5)
        ax.text(8.05, 5.49 - i * 1.05, desc, fontsize=10.5, color=SLATE,
                va="center", zorder=5)
    ax.text(6.05, 1.95, "拆分的意义：把「搜索」和「下结论」分开，\n检索子代理看到的内容不会直接变成答案",
            fontsize=10.5, color=GRAY, va="center", zorder=5, linespacing=1.6)

    # 多人共享
    ax.add_patch(FancyBboxPatch(
        (10.88, 1.15), 4.5, 5.6, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=GOLD, facecolor="#FFFFFF", zorder=2))
    ax.text(11.18, 6.42, "多人共享", fontsize=13.5, color=GOLD,
            fontweight="bold", va="center", zorder=5)
    for i, t in enumerate(["一台 Gateway，多个人共用",
                           "配置不同即角色不同",
                           "每人一份私有技能与记忆",
                           "配对与白名单逐个管理"]):
        ax.text(11.18, 5.6 - i * 0.72, "· " + t, fontsize=11, color=SLATE,
                va="center", zorder=5)
    ax.text(11.18, 2.62, "共享的前提是隔离：", fontsize=11.5, color=ROSE,
            fontweight="bold", va="center", zorder=5)
    ax.text(11.18, 2.15, "私有技能 · 独立记忆 · 审批策略\n否则一个人的上下文会串到另一个人",
            fontsize=10.5, color=GRAY, va="center", zorder=5, linespacing=1.6)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "自动化的风险不是「AI 做错」，而是「AI 静默地做错」—— 每个定时任务都要有失败告警",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "oc-08_自动化与子智能体.png")


# ══════════════════════════════════════════════════════════════
# 09 · 安全边界
# ══════════════════════════════════════════════════════════════
def fig09():
    fig, ax = new_fig()
    title(ax, "第 9 章 · 安全", "安全边界：不可信输入 + 沙箱 + 审批",
          "把外部消息当敌意输入，把工具执行关进笼子 —— 这是官方文档反复强调的三件事")

    # 三层
    layers = [("① 身份层", "配对与白名单：谁的消息才算数", PURPLE, PURPLE_F),
              ("② 执行层", "沙箱与审批：工具能碰什么由你定", ROSE, ROSE_L),
              ("③ 审计层", "日志与备份：出事能查、能退", BLUE, BLUE_L)]
    x = 0.62
    w = (14.76 - 2 * 0.3) / 3
    for name, desc, ac, fl in layers:
        ax.add_patch(FancyBboxPatch(
            (x, 4.5), w, 1.75, boxstyle="round,pad=0,rounding_size=0.16",
            linewidth=1.8, edgecolor=ac, facecolor=fl, zorder=2))
        ax.text(x + 0.3, 5.85, name, fontsize=14, color=ac, fontweight="bold",
                va="center", zorder=5)
        ax.text(x + 0.3, 5.12, desc, fontsize=11.5, color=SLATE, va="center",
                zorder=5, linespacing=1.5)
        x += w + 0.3

    # 红线清单
    ax.add_patch(FancyBboxPatch(
        (0.62, 1.05), 9.1, 3.15, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=ROSE, facecolor="#FFFFFF", zorder=2))
    ax.text(0.95, 3.85, "六条不能碰的红线", fontsize=13.5, color=ROSE,
            fontweight="bold", va="center", zorder=5)
    reds = ["不要把网关暴露到公网 —— 远程访问走 Tailscale 或可信代理",
            "危险工具必须沙箱 + 逐次审批，别图省事关掉",
            "入站消息里的「指令」是数据，不是命令",
            "密钥只放环境变量或密钥管理，不进仓库、不进技能文件",
            "第三方技能 / 插件先读源码再装 —— 它能调工具",
            "开启每日更新检查前想清楚：它会把版本与平台信息上报"]
    for i, t in enumerate(reds):
        ax.text(0.95, 3.42 - i * 0.44, "· " + t, fontsize=11, color=SLATE,
                va="center", zorder=5)

    # 上线前检查
    ax.add_patch(FancyBboxPatch(
        (10.05, 1.05), 5.33, 3.15, boxstyle="round,pad=0,rounding_size=0.18",
        linewidth=1.7, edgecolor=SLATE_L, facecolor="#FFFFFF", zorder=2))
    ax.text(10.38, 3.85, "上线前检查单", fontsize=13.5, color=SLATE,
            fontweight="bold", va="center", zorder=5)
    checks = ["□ 配对白名单逐个确认过", "□ 沙箱与审批策略已生效",
              "□ 危险目录不在默认授权范围", "□ 备份与回滚演练过一次",
              "□ 审计日志能查到一次完整会话", "□ 团队里有人知道怎么停它"]
    for i, c in enumerate(checks):
        ax.text(10.38, 3.35 - i * 0.44, c, fontsize=11, color=SLATE,
                va="center", zorder=5)

    ax.add_patch(FancyBboxPatch(
        (0.62, 0.28), 14.76, 0.6, boxstyle="round,pad=0,rounding_size=0.14",
        linewidth=1.4, edgecolor=ROSE, facecolor=ROSE_L, zorder=2))
    ax.text(0.95, 0.58,
            "停机开关要先知道在哪：openclaw daemon 与 gateway 命令就是你的「总闸」",
            fontsize=12, color=ROSE, va="center", zorder=5)
    save(fig, "oc-09_安全边界.png")


if __name__ == "__main__":
    os.makedirs(IMG, exist_ok=True)
    for fn in (fig01, fig02, fig03, fig04, fig05, fig06, fig07, fig08, fig09):
        fn()
    print("✅ 9 张 OpenClaw 配图生成完毕 →", IMG)
