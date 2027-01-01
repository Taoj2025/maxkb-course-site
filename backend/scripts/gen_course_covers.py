#!/usr/bin/env python3
"""
课程封面图生成器
用 PIL 直接绘制（无外部依赖），风格与站点蓝紫科技风一致。
"""
import os
from PIL import Image, ImageDraw, ImageFont

# 输出目录：默认服务器路径，本地跑时用环境变量覆盖
# （Windows 上没有 /var/www，本地要能生成预览图）
OUT = os.environ.get('COURSE_COVER_OUT', '/var/www/maxkb-course-site/assets/images/courses')
os.makedirs(OUT, exist_ok=True)

# 字体候选：服务器是 Linux 字体路径，本地是 Windows 字体路径
# （只在本机生成时用得上 —— 服务器上有 Noto CJK 兜底）
_LOCAL_FONTS = [
    'C:/Windows/Fonts/msyhbd.ttc',
    'C:/Windows/Fonts/msyh.ttc',
    'C:/Windows/Fonts/simhei.ttf',
]

W, H = 800, 450

FONT_CANDIDATES = [
    ('C:/Windows/Fonts/msyhbd.ttc', 0),
    ('C:/Windows/Fonts/simhei.ttf', 0),
    ('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', 2),
    ('/usr/share/fonts/truetype/wqy/wqy-microhei.ttc', 0),
    ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 0),
]
FONT_REG = [
    ('C:/Windows/Fonts/msyh.ttc', 0),
    ('C:/Windows/Fonts/simhei.ttf', 0),
    ('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 2),
    ('/usr/share/fonts/truetype/wqy/wqy-microhei.ttc', 0),
    ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 0),
]


def find_font(cands, size):
    for p, idx in cands:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size, index=idx)
            except Exception:
                continue
    return ImageFont.load_default()


def gradient(c1, c2):
    """对角线性渐变"""
    img = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(img)
    for y in range(H):
        for x in range(0, W, 4):
            t = (x / W * 0.55 + y / H * 0.45)
            r = int(c1[0] + (c2[0] - c1[0]) * t)
            g = int(c1[1] + (c2[1] - c1[1]) * t)
            b = int(c1[2] + (c2[2] - c1[2]) * t)
            d.rectangle([x, y, x + 3, y], fill=(r, g, b))
    return img


def glow(img, cx, cy, r, color, alpha=48):
    """径向光晕"""
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    steps = 40
    for i in range(steps, 0, -1):
        rr = r * i / steps
        a = int(alpha * (1 - i / steps) ** 1.4)
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=color + (a,))
    return Image.alpha_composite(img.convert('RGBA'), layer)


def grid_lines(d, spacing=48, color=(255, 255, 255, 14)):
    for x in range(0, W, spacing):
        d.line([(x, 0), (x, H)], fill=color, width=1)
    for y in range(0, H, spacing):
        d.line([(0, y), (W, y)], fill=color, width=1)


def nodes(d, pts, color=(255, 255, 255, 46), r=4):
    for (x, y) in pts:
        d.ellipse([x - r, y - r, x + r, y + r], fill=color)


def build(filename, c1, c2, title, subtitle, badge, motif):
    img = gradient(c1, c2).convert('RGBA')
    img = glow(img, 150, 90, 300, (255, 255, 255))
    img = glow(img, 690, 390, 260, (255, 255, 255))
    d = ImageDraw.Draw(img, 'RGBA')
    grid_lines(d)

    # 装饰motif
    motif(d)

    # 底部渐深遮罩，保证文字可读
    shade = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    for y in range(H - 220, H):
        a = int(135 * ((y - (H - 220)) / 220) ** 1.25)
        sd.line([(0, y), (W, y)], fill=(8, 10, 30, a))
    img = Image.alpha_composite(img, shade)
    d = ImageDraw.Draw(img, 'RGBA')

    # 徽章
    # ⚠️ PIL 在 RGBA 混合模式下，rounded_rectangle 同时传 fill+outline 会把 outline 当实心填充画，
    #    且半透明 fill 会被合成成不透明块。正确做法：单独一层 alpha 合成。
    f_badge = find_font(FONT_CANDIDATES, 26)
    tb = d.textbbox((0, 0), badge, font=f_badge)
    bw = tb[2] - tb[0] + 36
    badge_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    bl = ImageDraw.Draw(badge_layer)
    bl.rounded_rectangle([56, 52, 56 + bw, 52 + 50], radius=25,
                         fill=(255, 255, 255, 42), outline=(255, 255, 255, 120), width=2)
    img = Image.alpha_composite(img, badge_layer)
    d = ImageDraw.Draw(img, 'RGBA')
    d.text((56 + 18, 52 + 13), badge, font=f_badge, fill=(255, 255, 255, 248))

    # 标题
    f_title = find_font(FONT_CANDIDATES, 54)
    d.text((56, H - 172), title, font=f_title, fill=(255, 255, 255, 255))

    # 副标题
    f_sub = find_font(FONT_REG, 28)
    d.text((58, H - 100), subtitle, font=f_sub, fill=(255, 255, 255, 205))

    # 底部装饰线
    d.rounded_rectangle([56, H - 44, 200, H - 40], radius=2, fill=(255, 255, 255, 200))

    out = os.path.join(OUT, filename)
    img.convert('RGB').save(out, 'JPEG', quality=88, optimize=True)
    print('OK', out)


def motif_neural(d):
    """神经网络节点 motif —— 深度学习"""
    layers = [[(560, 110), (560, 175), (560, 240)],
              [(640, 90), (640, 150), (640, 210), (640, 270)],
              [(720, 130), (720, 200)]]
    for i in range(len(layers) - 1):
        for a in layers[i]:
            for b in layers[i + 1]:
                d.line([a, b], fill=(255, 255, 255, 34), width=2)
    for i, l in enumerate(layers):
        for (x, y) in l:
            r = 9 - i
            d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, 120))
    nodes(d, [(120, 330), (185, 380), (250, 325)], (255, 255, 255, 40), 5)


def motif_boxes(d):
    """检测框 motif —— 目标检测"""
    boxes = [(548, 120, 648, 205), (630, 180, 712, 250), (676, 96, 736, 152)]
    for i, b in enumerate(boxes):
        col = [(120, 230, 255, 150), (255, 190, 120, 150), (180, 255, 190, 150)][i]
        d.rounded_rectangle(list(b), radius=6, outline=col, width=3)
    # 十字准星
    d.line([(520, 90), (560, 90)], fill=(255, 255, 255, 90), width=3)
    d.line([(540, 70), (540, 110)], fill=(255, 255, 255, 90), width=3)
    nodes(d, [(140, 340), (210, 300), (280, 360)], (255, 255, 255, 38), 5)


def motif_flow(d):
    """流程编排 motif —— FDE / Agent"""
    pts = [(540, 160), (630, 105), (630, 215), (720, 160)]
    for i in range(len(pts) - 1):
        d.line([pts[i], pts[i + 1]], fill=(255, 255, 255, 60), width=3)
    for (x, y) in pts:
        d.rounded_rectangle([x - 26, y - 22, x + 26, y + 22], radius=8,
                            fill=(255, 255, 255, 46), outline=(255, 255, 255, 120), width=2)
    nodes(d, [(130, 335), (200, 285), (270, 350)], (255, 255, 255, 38), 5)


def motif_office(d):
    """办公文档流转 motif —— WorkBuddy 办公智能化

    三张叠放的文档（带文字行）+ 一条流向下一个产物的箭头，
    右上角一个对勾表示「任务已交付」。
    """
    # 叠放的三张文档
    for i, (x, y) in enumerate([(556, 96), (578, 118), (600, 140)]):
        d.rounded_rectangle([x, y, x + 96, y + 126], radius=8,
                            fill=(255, 255, 255, 30 + i * 12),
                            outline=(255, 255, 255, 80 + i * 25), width=2)
        # 文档里的文字行
        for ln in range(4):
            w = 64 if ln % 2 == 0 else 44
            d.line([x + 12, y + 20 + ln * 18, x + 12 + w, y + 20 + ln * 18],
                   fill=(255, 255, 255, 70), width=3)
    # 交付对勾
    d.line([676, 108, 692, 126], fill=(255, 255, 255, 190), width=5)
    d.line([692, 126, 722, 88], fill=(255, 255, 255, 190), width=5)
    # ⚠️ 这里原本画了一排「任务流小方块」，但它落在标题基线区间内
    #    （标题画在 H-172，54px 字高，正好压住右端的「化」字）——
    #    截图才发现的。改成画在文档堆左侧，不与标题抢位置。
    for i in range(3):
        by = 108 + i * 56
        d.rounded_rectangle([520, by, 544, by + 24], radius=5,
                            fill=(255, 255, 255, 30), outline=(255, 255, 255, 80), width=2)
    nodes(d, [(135, 340), (205, 296), (275, 352)], (255, 255, 255, 38), 5)


def motif_tokens(d):
    """分词与注意力 motif —— 大语言模型专题

    左侧一串 token 小方块（长度不一，表示切分不均），右侧三道注意力连线，
    下方一条自回归箭头 —— 一个「下一个 token」的预测循环。
    """
    # token 小方块（长度不一）
    x = 520
    for w in (46, 30, 62, 38, 54, 26):
        d.rounded_rectangle([x, 120, x + w, 152], radius=6,
                            fill=(255, 255, 255, 34), outline=(255, 255, 255, 96), width=2)
        x += w + 12
    # 注意力连线：最后一个 token 连回前面的
    for sx in (560, 640, 700):
        d.line([sx, 156, 726, 196], fill=(255, 255, 255, 70), width=2)
    d.ellipse([716, 186, 740, 210], fill=(255, 255, 255, 150))
    # 自回归循环箭头
    d.arc([500, 220, 760, 300], start=200, end=340, fill=(255, 255, 255, 80), width=3)
    nodes(d, [(135, 340), (205, 296), (275, 352)], (255, 255, 255, 38), 5)


def motif_claw(d):
    """门控 + 渠道 motif —— OpenClaw 实战

    中间一个圆角「Gateway」方块（带天线弧线），四周放射出渠道小图标，
    右下角一个终端方框表示 CLI —— 一个网关接住所有入口。
    """
    # 中央 Gateway
    d.rounded_rectangle([586, 132, 700, 232], radius=14,
                        fill=(255, 255, 255, 34), outline=(255, 255, 255, 120), width=3)
    for i in range(3):
        d.rounded_rectangle([606 + i * 26, 168, 618 + i * 26, 198], radius=4,
                            fill=(255, 255, 255, 70))
    # 天线弧线
    for r in (34, 52, 70):
        d.arc([643 - r, 132 - r, 643 + r, 132 + r], start=200, end=340,
              fill=(255, 255, 255, 70), width=2)
    # 放射的渠道小方块
    for (cx, cy) in [(516, 96), (516, 250), (770, 96), (770, 250), (643, 292)]:
        d.rounded_rectangle([cx - 20, cy - 16, cx + 20, cy + 16], radius=6,
                            fill=(255, 255, 255, 30), outline=(255, 255, 255, 90), width=2)
    nodes(d, [(135, 340), (205, 296), (275, 352)], (255, 255, 255, 38), 5)


def motif_curve(d):
    """拟合曲线 motif —— 机器学习专题

    左侧一列散点，中间一条上升的趋势线，右侧一个「预测点」，
    底部一条残差竖线 —— 一张图说清「拟合 + 误差」。
    """
    # 散点
    pts = [(556, 250), (592, 226), (622, 238), (652, 202),
           (684, 214), (714, 182), (742, 168)]
    for (x, y) in pts:
        d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=(255, 255, 255, 120))
    # 趋势线
    d.line([(548, 262), (752, 158)], fill=(255, 255, 255, 170), width=4)
    # 预测点（虚线圈）
    d.ellipse([(770 - 9), (148 - 9), (770 + 9), (148 + 9)], outline=(255, 255, 255, 200), width=3)
    # 残差竖线
    d.line([(622, 238), (622, 212)], fill=(255, 255, 255, 110), width=2)
    # 坐标轴
    d.line([(520, 300), (760, 300)], fill=(255, 255, 255, 70), width=2)
    d.line([(520, 120), (520, 300)], fill=(255, 255, 255, 70), width=2)
    nodes(d, [(135, 340), (205, 296), (275, 352)], (255, 255, 255, 38), 5)


def motif_scenes(d):
    """场景矩阵 motif —— 企业场景包"""
    for r in range(3):
        for c in range(3):
            x, y = 545 + c * 62, 105 + r * 56
            d.rounded_rectangle([x, y, x + 46, y + 38], radius=7,
                                fill=(255, 255, 255, 38), outline=(255, 255, 255, 95), width=2)
    nodes(d, [(135, 340), (205, 300), (275, 355)], (255, 255, 255, 38), 5)


build('deep-learning.jpg', (49, 46, 129), (124, 58, 237),
      '深度学习专题', '9 章讲解 · 7 大实验 · 工业视觉落地',
      '旗舰专题', motif_neural)

build('object-detection.jpg', (15, 118, 110), (13, 148, 136),
      '目标检测专题', 'arXiv 精读 · YOLO 演进 · 损失函数设计',
      '旗舰专题', motif_boxes)

build('maxkb-fde.jpg', (30, 41, 59), (59, 46, 191),
      'MaxKB FDE 教学实战课', 'RAG · Agent · Workflow · MCP',
      '主课程', motif_flow)

build('enterprise-scenarios.jpg', (124, 45, 18), (194, 65, 12),
      '5 大企业场景实战包', '金融 · 制造 · 医疗 · 政务 · 教育',
      '场景实战', motif_scenes)

# WorkBuddy 办公智能化 —— 腾讯云蓝紫调（与 WorkBuddy 品牌色一致）
build('workbuddy.jpg', (14, 39, 92), (79, 70, 229),
      'WorkBuddy 办公智能化', '一句话下达任务 · AI 自主规划交付成果',
      'AI 办公专题', motif_office)

# 机器学习专题 —— 靛蓝调（散点 / 拟合曲线）
build('ml.jpg', (27, 42, 96), (37, 99, 235),
      '机器学习专题', '数据 · 模型 · 评估 · 上线闭环',
      '算法专题', motif_curve)

# 大语言模型专题 —— 深蓝紫调（自注意力 / token 链）
build('llm.jpg', (30, 27, 75), (124, 58, 237),
      '大语言模型专题', 'Transformer 原理 · 微调 · 评测与安全',
      '模型专题', motif_tokens)

# OpenClaw 实战 —— 墨黑青调（网关 + 多渠道）
build('openclaw.jpg', (12, 34, 51), (13, 148, 136),
      'OpenClaw 实战', '自建 AI 助手 · 渠道接入 · 技能与安全',
      'Agent 实战', motif_claw)
