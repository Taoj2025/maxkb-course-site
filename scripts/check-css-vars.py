#!/usr/bin/env python3
"""CSS 变量自检：找出「用了但没定义」的 var()。

为什么需要它（2027-01-01 加）：
    令牌化改造时给 `.hero` 的渐变换成了 var(--indigo-deep) / var(--indigo-mid)，
    但 --indigo-mid 只写了「使用」没写「定义」。CSS 变量未定义时，
    **整条声明会被丢弃**（不是回退到某个默认值）——
    于是 .hero 的 background-image 变成 none，渐变背景整个消失，
    而 h1 又是白字 + 渐变文字，于是白字画在白底上，首屏几乎全白。

    这个 bug 完全静默：页面能加载、没有 JS 报错、控制台干净，
    只有肉眼看截图才发现。而 CI 里没有任何检查会拦它。

用法：
    python scripts/check-css-vars.py          # 检查并输出明细
    python scripts/check-css-vars.py --strict # 有问题就退出码 1（CI 用）
"""

import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 需要检查的文件：全站样式表 + 各页面的内联 <style>
FILES = [
    "assets/css/style.css",
]

# 变量可以来自外部（比如字体），忽略这几个
IGNORED = set()


def collect_inline_styles():
    """收集各 HTML 页面内联 <style> 块里的变量定义与使用。"""
    out = []
    for name in sorted(os.listdir(ROOT)):
        if not name.endswith(".html"):
            continue
        path = os.path.join(ROOT, name)
        s = io.open(path, encoding="utf-8").read()
        for m in re.finditer(r"<style[^>]*>(.*?)</style>", s, re.S):
            out.append((name, m.group(1)))
    return out


def analyze(name, text, extra_defined=()):
    defined = set(re.findall(r"(--[a-zA-Z0-9_-]+)\s*:", text)) | set(extra_defined)
    used = set(re.findall(r"var\(\s*(--[a-zA-Z0-9_-]+)", text))
    # var(--x, fallback) 带兜底值的算已定义
    for m in re.finditer(r"var\(\s*(--[a-zA-Z0-9_-]+)\s*,", text):
        defined.add(m.group(1))
    missing = sorted(used - defined - IGNORED)
    return missing


def main():
    strict = "--strict" in sys.argv

    # 主样式表定义的变量 = 全站可用
    main_css = io.open(os.path.join(ROOT, FILES[0]), encoding="utf-8").read()
    global_defined = set(re.findall(r"(--[a-zA-Z0-9_-]+)\s*:", main_css))

    problems = []

    m = analyze(FILES[0], main_css)
    if m:
        problems.append((FILES[0], m))

    for page, css in collect_inline_styles():
        m = analyze(page, css, extra_defined=global_defined)
        if m:
            problems.append((page + " (内联 <style>)", m))

    if problems:
        print("❌ 发现未定义的 CSS 变量：\n")
        for where, missing in problems:
            print(f"  {where}")
            for v in missing:
                print(f"      {v}")
        print()
        print("   CSS 变量未定义时，使用它的整条声明会被丢弃（不是回退默认值），")
        print("   表现为「某块背景/颜色整个消失」，且不会有任何报错。")
        sys.exit(1 if strict else 0)

    total = len(global_defined)
    print(f"✅ CSS 变量自检通过（主样式表定义 {total} 个变量，无未定义引用）")
    if not strict:
        print("   （加 --strict 可在 CI 里失败退出）")


if __name__ == "__main__":
    main()
