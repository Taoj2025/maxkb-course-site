#!/usr/bin/env python3
"""
课程介绍图生成器
为每门课生成一张 1600x900 的介绍图（章节结构 + 核心要点可视化），
供市场卡片、课程页顶部、学习页头图使用。
"""
import os
import textwrap

from PIL import Image, ImageDraw, ImageFont

OUT = '/var/www/maxkb-course-site/assets/images/course-intro'
os.makedirs(OUT, exist_ok=True)

W, H = 1600, 900

BOLD = ('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', 2)
REG = ('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 2)
MONO = ('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf', 0)


def font(spec, size):
    path, idx = spec
    return ImageFont.truetype(path, size, index=idx)


def gradient(c1, c2, diagonal=True):
    img = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(img)
    for y in range(H):
        for x in range(0, W, 4):
            t = (x / W * 0.6 + y / H * 0.4) if diagonal else (y / H)
            r = int(c1[0] + (c2[0] - c1[0]) * t)
            g = int(c1[1] + (c2[1] - c1[1]) * t)
            b = int(c1[2] + (c2[2] - c1[2]) * t)
            d.rectangle([x, y, x + 3, y], fill=(r, g, b))
    return img


def glow(img, cx, cy, r, alpha=40):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for i in range(40, 0, -1):
        rr = r * i / 40
        a = int(alpha * (1 - i / 40) ** 1.4)
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(255, 255, 255, a))
    return Image.alpha_composite(img.convert('RGBA'), layer)


def card(d, x, y, w, h, alpha=30, radius=18, border=True):
    """半透明卡片（用单独图层合成，避免 RGBA 混合模式的问题）"""
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.rounded_rectangle([x, y, x + w, y + h], radius=radius, fill=(255, 255, 255, alpha))
    if border:
        ld.rounded_rectangle([x, y, x + w, y + h], radius=radius,
                             outline=(255, 255, 255, 70), width=2)
    return layer


def build(filename, c1, c2, badge, title, subtitle, chapters, points, motif=None):
    img = gradient(c1, c2)
    img = glow(img, 200, 120, 420, 42)
    img = glow(img, 1420, 780, 380, 34)
    d = ImageDraw.Draw(img, 'RGBA')

    # 网格纹理
    grid = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grid)
    for x in range(0, W, 60):
        gd.line([(x, 0), (x, H)], fill=(255, 255, 255, 10), width=1)
    for y in range(0, H, 60):
        gd.line([(0, y), (W, y)], fill=(255, 255, 255, 10), width=1)
    img = Image.alpha_composite(img, grid)
    d = ImageDraw.Draw(img, 'RGBA')

    # 装饰 motif
    if motif:
        motif(d)

    # 左侧信息区（暗化遮罩保证文字可读）
    shade = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    for x in range(0, 900):
        a = int(140 * (1 - x / 900) ** 1.2)
        sd.line([(x, 0), (x, H)], fill=(6, 8, 26, a))
    img = Image.alpha_composite(img, shade)
    d = ImageDraw.Draw(img, 'RGBA')

    # 徽章
    fb = font(BOLD, 30)
    tb = d.textbbox((0, 0), badge, font=fb)
    bw = tb[2] - tb[0] + 44
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    bl = ImageDraw.Draw(layer)
    bl.rounded_rectangle([80, 76, 80 + bw, 76 + 58], radius=29,
                         fill=(255, 255, 255, 42), outline=(255, 255, 255, 120), width=2)
    img = Image.alpha_composite(img, layer)
    d = ImageDraw.Draw(img, 'RGBA')
    d.text((80 + 22, 76 + 13), badge, font=fb, fill=(255, 255, 255, 250))

    # 主标题
    ft = font(BOLD, 68)
    d.text((80, 168), title, font=ft, fill=(255, 255, 255, 255))

    # 副标题
    fs = font(REG, 32)
    d.text((82, 268), subtitle, font=fs, fill=(255, 255, 255, 210))

    # 分隔线
    d.rounded_rectangle([80, 330, 300, 334], radius=2, fill=(255, 255, 255, 190))

    # 章节列表
    fc = font(REG, 25)
    fb2 = font(BOLD, 24)
    y = 366
    for i, ch in enumerate(chapters):
        # 序号圆
        layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        cl = ImageDraw.Draw(layer)
        cl.ellipse([80, y, 118, y + 38], fill=(255, 255, 255, 46),
                    outline=(255, 255, 255, 110), width=2)
        img = Image.alpha_composite(img, layer)
        d = ImageDraw.Draw(img, 'RGBA')
        d.text((92, y + 6), str(i + 1), font=fb2, fill=(255, 255, 255, 235))
        d.text((136, y + 5), ch, font=fc, fill=(255, 255, 255, 225))
        y += 52

    # 核心要点（右下）
    if points:
        y0 = H - 180
        layer = card(d, 960, y0, 560, 140, alpha=26)
        img = Image.alpha_composite(img, layer)
        d = ImageDraw.Draw(img, 'RGBA')
        fp = font(BOLD, 24)
        d.text((996, y0 + 22), '核心要点', font=fp, fill=(255, 255, 255, 240))
        fpp = font(REG, 22)
        yy = y0 + 60
        for p in points[:3]:
            d.ellipse([998, yy + 9, 1008, yy + 19], fill=(255, 255, 255, 190))
            d.text((1022, yy), p, font=fpp, fill=(255, 255, 255, 205))
            yy += 32

    out = os.path.join(OUT, filename)
    img.convert('RGB').save(out, 'JPEG', quality=88, optimize=True)
    print('OK', out)


# ── 1. MaxKB FDE 教学实战课 ──
def motif_fde(d):
    # 流程节点
    nodes = [(1010, 150), (1160, 110), (1310, 150), (1160, 250)]
    for i in range(len(nodes) - 1):
        d.line([nodes[i], nodes[i + 1]], fill=(255, 255, 255, 55), width=3)
    for (x, y) in nodes:
        d.rounded_rectangle([x - 32, y - 26, x + 32, y + 26], radius=9,
                            fill=(255, 255, 255, 40), outline=(255, 255, 255, 110), width=2)
    d.rounded_rectangle([1380, 300, 1520, 420], radius=12,
                        fill=(255, 255, 255, 34), outline=(255, 255, 255, 95), width=2)
    d.text((1404, 340), 'RAG', font=font(MONO, 26), fill=(255, 255, 255, 190))


build(
    'maxkb-fde.jpg', (20, 24, 60), (79, 70, 229),
    '主课程 · 9 章体系',
    'MaxKB FDE 教学实战课',
    '企业级 AI 落地 · 从概念到可交付',
    ['课程概述与 AI 落地定位', '环境准备 · Docker 与模型 API',
     'RAG 检索增强生成原理', 'LangChain 应用框架',
     'Workflow 可视化工作流', 'MCP 模型上下文协议',
     '6 步端到端实操', '5 大企业场景与 ROI'],
    ['理论 30% + 实操 50% + 场景 20%', '6 步跑通从部署到嵌入', '配套源码与部署脚本'],
    motif_fde,
)

# ── 2. 深度学习专题 ──
def motif_dl(d):
    # 神经网络节点
    layers = [[(1060, 120), (1060, 190), (1060, 260)],
              [(1160, 100), (1160, 165), (1160, 230), (1160, 295)],
              [(1260, 135), (1260, 205), (1260, 275)]]
    for i in range(len(layers) - 1):
        for a in layers[i]:
            for b in layers[i + 1]:
                d.line([a, b], fill=(255, 255, 255, 30), width=2)
    for i, l in enumerate(layers):
        for (x, y) in l:
            r = 10 - i
            d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, 110))
    d.text((1370, 180), 'CNN', font=font(MONO, 30), fill=(255, 255, 255, 170))
    d.text((1370, 224), 'RNN', font=font(MONO, 30), fill=(255, 255, 255, 170))
    d.text((1370, 268), 'Transformer', font=font(MONO, 22), fill=(255, 255, 255, 150))


build(
    'deep-learning.jpg', (35, 12, 76), (124, 58, 237),
    '旗舰专题 · 9 章 + 7 实验',
    '深度学习专题',
    '从原理到工业视觉落地的完整路径',
    ['AI 概述与数学基础', '全连接神经网络 MLP',
     'CNN 卷积神经网络', 'ResNet 与现代 CNN',
     'RNN / LSTM 时序建模', 'Transformer 注意力机制',
     'BERT / GPT 预训练大模型', '生成模型 GAN/VAE/扩散',
     '迁移学习与工程化部署'],
    ['9 章讲解 + 7 大可复现实验', '配套数据集与源码包', '工业产线真实案例'],
    motif_dl,
)

# ── 3. 目标检测专题 ──
def motif_od(d):
    boxes = [(1030, 140, 1150, 245), (1130, 210, 1250, 300), (1270, 110, 1350, 180)]
    cols = [(120, 230, 255, 160), (255, 190, 120, 160), (180, 255, 190, 160)]
    for i, b in enumerate(boxes):
        d.rounded_rectangle(list(b), radius=7, outline=cols[i], width=3)
    d.line([(1420, 100), (1450, 100)], fill=(255, 255, 255, 110), width=3)
    d.line([(1435, 85), (1435, 115)], fill=(255, 255, 255, 110), width=3)
    d.text((1380, 300), 'DETR', font=font(MONO, 26), fill=(255, 255, 255, 160))
    d.text((1380, 340), 'DINO', font=font(MONO, 26), fill=(255, 255, 255, 160))
    d.text((1380, 380), 'YOLOv8', font=font(MONO, 22), fill=(255, 255, 255, 145))


build(
    'object-detection.jpg', (8, 45, 45), (13, 148, 136),
    '旗舰专题 · 30 篇论文精读',
    '目标检测专题',
    '从原理到发论文的完整方法论',
    ['检测器通用架构', 'YOLO 实时检测演进',
     '近三年 arXiv 精读', 'NMS 与 IoU 实战',
     '最小检测器从零实现', 'DINO 复现要点',
     'DEIM 高效训练', 'RT-DETR 实时检测',
     '开题方向与论文写作'],
    ['30 篇论文精读笔记', '9 张自绘原理架构图', '6 个可直接开题方向'],
    motif_od,
)

# ── 4. 5 大企业场景实战包 ──
def motif_scene(d):
    for r in range(2):
        for c in range(3):
            x, y = 1040 + c * 78, 140 + r * 70
            d.rounded_rectangle([x, y, x + 58, y + 46], radius=9,
                                fill=(255, 255, 255, 36), outline=(255, 255, 255, 100), width=2)
    d.text((1040, 300), '客服', font=font(REG, 24), fill=(255, 255, 255, 160))
    d.text((1130, 300), '备课', font=font(REG, 24), fill=(255, 255, 255, 160))
    d.text((1220, 300), '文献', font=font(REG, 24), fill=(255, 255, 255, 160))
    d.text((1040, 340), '知识库', font=font(REG, 24), fill=(255, 255, 255, 160))
    d.text((1130, 340), '导诊', font=font(REG, 24), fill=(255, 255, 255, 160))


build(
    'enterprise-scenarios.jpg', (70, 22, 10), (194, 65, 12),
    '场景实战 · 5 大行业',
    '5 大企业场景实战包',
    '真实需求画像与 ROI 测算',
    ['高校客服知识库', '教师备课助手',
     '文献精读工作流', '企业知识库平台',
     '医院导诊机器人'],
    ['需求访谈提纲模板', 'ROI 测算表模板', '四步法：需求→知识库→工作流→验收'],
    motif_scene,
)

print('\n✓ 课程介绍图生成完成')

# ---------- 校验：DB 里登记的路径必须真实存在 ----------
# 教训：曾出现「seed 用 slug 命名 / 生成器用短名命名」→ 图片全 404。
#        故生成后立刻校验，避免再次踩坑。
import json
import subprocess
try:
    out = subprocess.run(
        ['bash', '-c',
         """PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -tAc \"SELECT image_url FROM course_media WHERE media_type='cover'\""""],
        capture_output=True, text=True).stdout
    SITE = '/var/www/maxkb-course-site'
    missing = []
    for line in out.strip().splitlines():
        line = line.strip()
        if not line:
            continue
        p = os.path.join(SITE, line)
        if not os.path.exists(p):
            missing.append(line)
    if missing:
        print('\n✗ DB 登记的图片路径不存在（会导致前台 404）：')
        for m in missing:
            print('   -', m)
        raise SystemExit(1)
    print('✓ DB 登记的课程介绍图路径全部存在')
except SystemExit:
    raise
except Exception as e:
    print('（跳过路径校验：', e, '）')
