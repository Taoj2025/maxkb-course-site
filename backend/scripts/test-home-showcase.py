#!/usr/bin/env python3
"""
首页动态展示验收
覆盖：真实数据驱动 / 图片路径可达 / 轮播逻辑 / 无障碍 / 降级
"""
import json
import os
import re
import subprocess
import urllib.error
import urllib.parse
import urllib.request

SITE = '/var/www/maxkb-course-site'
BASE = 'https://taotaoedu.ltd'
P = 0
F = 0


def chk(name, cond, extra=''):
    global P, F
    if cond:
        print(f'  ✓ {name}')
        P += 1
    else:
        print(f'  ✗ {name} {extra}')
        F += 1


def http_status(url):
    try:
        # 中文文件名必须 URL 编码（浏览器会自动编码，裸传会 404）
        url = urllib.parse.quote(url, safe=':/?&=%')
        req = urllib.request.Request(url, method='HEAD')
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception:
        return 0


print('════════ 首页动态展示验收 ════════\n')

html = open(f'{SITE}/index.html', encoding='utf-8').read()
js = open(f'{SITE}/assets/js/home-showcase.js', encoding='utf-8').read()

print('【1】区块与脚本已接入')
chk('index.html 含 hs-showcase 容器', 'id="hs-showcase"' in html)
chk('含轮播轨道 hs-track', 'id="hs-track"' in html)
chk('含左右切换按钮', 'id="hs-prev"' in html and 'id="hs-next"' in html)
chk('含圆点指示器', 'id="hs-dots"' in html)
chk('无障碍播报区', 'id="hs-live"' in html)
chk('已引入 home-showcase.js', 'home-showcase.js' in html)

print('\n【2】轮播逻辑')
chk('自动轮播定时器', 'setInterval' in js and 'INTERVAL' in js)
chk('切换函数 go()', re.search(r'function go\(i\)', js) is not None)
chk('支持左右键', 'ArrowLeft' in js and 'ArrowRight' in js)
chk('悬停暂停', 'mouseenter' in js and 'paused' in js)
chk('标签页隐藏时暂停', 'visibilitychange' in js)
chk('尊重 prefers-reduced-motion', 'prefers-reduced-motion' in js)
chk('圆点可点击跳转', 'data-goto' in js)
chk('aria-label 描述幻灯片', 'aria-roledescription' in js)

print('\n【3】数据来自真实接口（不是写死）')
chk('调用 /api/market/courses', '/api/market/courses' in js)
chk('调用 /api/media/course', '/api/media/course' in js)
chk('按 popular 排序取热门', 'sort=popular' in js)
chk('无写死的课程标题', '深度学习专题' not in js and 'MaxKB FDE' not in js)

print('\n【4】接口返回的字段够用')
with urllib.request.urlopen(f'{BASE}/api/market/courses?sort=popular') as x:
    d = json.loads(x.read())
chk('接口可用', d.get('ok') is True, f"({d.get('ok')})")
need = ['slug', 'title', 'subtitle', 'icon', 'price', 'min_plan',
        'lessons_count', 'sales', 'rating', 'cover_url', 'description', 'tags']
if d.get('items'):
    c = d['items'][0]
    missing = [k for k in need if c.get(k) in (None, '')]
    chk('字段齐全', not missing, f'缺: {missing}')

print('\n【5】图片路径真实可达（防 404）')
# DB 登记的课程介绍图
out = subprocess.run(
    ['bash', '-c',
     """PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -tAc "SELECT image_url FROM course_media WHERE media_type='cover'" """.replace('"""', '')],
    capture_output=True, text=True).stdout.strip()

paths = [l.strip() for l in out.splitlines() if l.strip()]
chk('DB 有 4 张介绍图', len(paths) == 4, f'({len(paths)})')
bad = []
for p in paths:
    if http_status(f'{BASE}/{p}') != 200:
        bad.append(p)
chk('★ 所有介绍图线上 200', not bad, str(bad))
# 本地文件存在
missing_local = [p for p in paths if not os.path.exists(os.path.join(SITE, p))]
chk('★ 所有介绍图本地存在', not missing_local, str(missing_local))

print('\n【6】课时配图可达')
out2 = subprocess.run(
    ['bash', '-c',
     """PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -tAc "SELECT image_url FROM course_lesson_media" """.replace('"""', '')],
    capture_output=True, text=True).stdout.strip()
lpaths = [l.strip() for l in out2.splitlines() if l.strip()]
chk('课时配图 ≥ 15 张', len(lpaths) >= 15, f'({len(lpaths)})')
bad2 = [p for p in lpaths if http_status(f'{BASE}/{p}') != 200]
chk('★ 所有课时配图线上 200', not bad2, str(bad2[:3]))

print('\n【7】正文内嵌配图')
out3 = subprocess.run(
    ['bash', '-c',
     """PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -tAc "SELECT COUNT(*) FROM course_lesson_contents WHERE content_body LIKE '%![插图]%'" """.replace('"""', '')],
    capture_output=True, text=True).stdout.strip()
chk('★ 正文中内嵌配图的课时 ≥ 13', int(out3 or 0) >= 13, f'({out3})')

print('\n【8】Markdown 渲染器支持图片')
for f in ['learn.html', 'admin-content.html']:
    c = open(os.path.join(SITE, f), encoding='utf-8').read()
    chk(f'{f} 支持 ![]() 图片语法', 'md-figure' in c and '!\\[' in c)

print('\n【9】响应式与降级')
chk('有移动端适配', '@media (max-width:900px)' in html)
chk('有空状态兜底', 'hs-empty' in html)
chk('图片加载失败不破版', 'onerror' in html or 'hs-media-ov' in html)

print('\n【10】只读保护文件未受影响')
for f in ['admin.html', 'articles.json']:
    r = subprocess.run(['git', '-C', SITE, 'diff', '--quiet', f])
    chk(f'{f} 未改动', r.returncode == 0)

print(f'\n════════ 结果：PASS={P} FAIL={F} ════════')
print('✅ 全部通过' if F == 0 else '❌ 存在失败项')
