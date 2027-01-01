"""
生成 sitemap.xml（2027-01-02 新增）

原 sitemap 是手工维护的，结果是：
  · 只列了 41 条 URL，articles.json 里已发布的 98 篇文章只进了 20 篇
  · lastmod 停在 2026-12-31，页面改了也不更新
  · 后台管理页 admin.html 被列进了 sitemap（页面本身是 noindex，不该进）
  · 三门「正文在数据库里」的专题课（WorkBuddy / 大语言模型 / OpenClaw）没有入口

现在这个脚本从三处取数据重新生成：
  1) 页面清单（PAGES，手工维护优先级与抓取频率，lastmod 取 git 最后改动时间）
  2) articles.json —— 已发布的文章全部进 sitemap（lastmod = 文章日期）
  3) 数据库课程 slug —— 专题课预览页（?course=xxx）

跑法：
    python scripts/build-sitemap.py            # 生成
    python scripts/build-sitemap.py --check     # 只比对，有差异退出码 1（可挂 CI）
"""

import io
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITEMAP = os.path.join(ROOT, "sitemap.xml")
ARTICLES = os.path.join(ROOT, "articles.json")
BASE = "https://taotaoedu.ltd"

# ── 页面清单 ──
# (路径, changefreq, priority)
# ⚠️ 后台页（admin*）一律不进 sitemap —— 它们是 noindex 的私有页面，
#    列进去等于告诉搜索引擎「这里有内容」，但爬进去拿到的是登录框。
PAGES = [
    ("", "weekly", "1.0"),
    ("latest.html", "daily", "0.95"),
    ("membership.html", "weekly", "0.95"),
    ("market.html", "daily", "0.9"),
    ("cases.html", "monthly", "0.9"),
    ("enterprise.html", "monthly", "0.9"),
    ("solutions.html", "weekly", "0.9"),
    ("fde-jobs.html", "daily", "0.85"),
    ("fde-skills.html", "weekly", "0.85"),
    ("fde-knowledge.html", "weekly", "0.85"),
    ("object-detection.html", "weekly", "0.85"),
    ("courses.html", "weekly", "0.8"),
    ("dl-course.html", "weekly", "0.8"),
    ("syllabus.html", "weekly", "0.8"),
    ("case-deep-learning.html", "monthly", "0.8"),
    ("learn.html", "weekly", "0.8"),
    ("about.html", "monthly", "0.75"),
    ("trial.html", "monthly", "0.75"),
    ("faq.html", "monthly", "0.6"),
    ("user.html", "monthly", "0.5"),
    ("student.html", "weekly", "0.5"),
]

# ── 数据库课程专题（正文在数据库里，学习页按 slug 加载）──
# 落点是学习页的课程预览（游客看到目录 + 解锁入口）
COURSE_SLUGS = [
    ("workbuddy-office", "WorkBuddy 办公智能化"),
    ("llm-fundamentals", "大语言模型专题"),
    ("openclaw-practice", "OpenClaw 实战"),
    ("machine-learning", "机器学习专题"),
    ("deep-learning-special", "深度学习专题"),
    ("object-detection-special", "目标检测专题"),
]


def git_lastmod(path):
    """文件在 git 里最后一次改动的日期（YYYY-MM-DD）；没有则回退到今天"""
    try:
        out = subprocess.run(
            ["git", "log", "-1", "--format=%cd", "--date=short", "--", path],
            cwd=ROOT, capture_output=True, text=True, timeout=30)
        d = out.stdout.strip()
        if re.match(r"^\d{4}-\d{2}-\d{2}$", d):
            return d
    except Exception:
        pass
    return "2027-01-02"


def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
             .replace('"', "&quot;"))


def build():
    urls = []

    for path, cf, pr in PAGES:
        loc = BASE + ("/" + path if path else "/")
        lm = git_lastmod(path or "index.html")
        urls.append((loc, lm, cf, pr))

    # 专题课预览页
    for slug, _name in COURSE_SLUGS:
        urls.append((f"{BASE}/learn.html?course={slug}", "2027-01-02", "weekly", "0.8"))

    # 文章：已发布的全部进（articles.json 是唯一清单来源）
    if os.path.exists(ARTICLES):
        with io.open(ARTICLES, encoding="utf-8") as f:
            data = json.load(f)
        items = data.get("items", data) if isinstance(data, dict) else data
        for it in items:
            slug = it.get("slug")
            if not slug:
                continue
            date = it.get("date") or it.get("published_at") or "2027-01-02"
            urls.append((f"{BASE}/article.html?slug={slug}", date, "monthly", "0.6"))

    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for loc, lm, cf, pr in urls:
        out.append("  <url>")
        out.append(f"    <loc>{esc(loc)}</loc>")
        out.append(f"    <lastmod>{lm}</lastmod>")
        out.append(f"    <changefreq>{cf}</changefreq>")
        out.append(f"    <priority>{pr}</priority>")
        out.append("  </url>")
    out.append("</urlset>")
    return "\n".join(out) + "\n"


def main():
    want = build()
    if "--check" in sys.argv:
        cur = io.open(SITEMAP, encoding="utf-8").read() if os.path.exists(SITEMAP) else ""
        if cur.replace("\r\n", "\n") != want:
            print("❌ sitemap.xml 与 scripts/build-sitemap.py 生成结果不一致")
            print("   跑一次：python scripts/build-sitemap.py")
            sys.exit(1)
        print("✅ sitemap.xml 已是最新（%d 条 URL）" % want.count("<url>"))
        return
    with io.open(SITEMAP, "w", encoding="utf-8", newline="\n") as f:
        f.write(want)
    print("✅ sitemap.xml 已生成：%d 条 URL" % want.count("<url>"))


if __name__ == "__main__":
    main()
