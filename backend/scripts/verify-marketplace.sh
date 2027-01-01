#!/bin/bash
# 课程市场交付验收脚本
echo "════════ 课程市场交付验收 ════════"
PASS=0; FAIL=0
chk() { if [ "$2" = "$3" ]; then echo "  ✓ $1"; PASS=$((PASS+1)); else echo "  ✗ $1 (期望 $3，实际 $2)"; FAIL=$((FAIL+1)); fi; }

echo ""
echo "【1】页面可达性（公网 HTTPS）"
for p in market.html case-deep-learning.html courses.html cases.html dl-course.html index.html; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "https://taotaoedu.ltd/$p")
  chk "$p" "$code" "200"
done

echo ""
echo "【2】静态资源"
for f in deep-learning object-detection maxkb-fde enterprise-scenarios; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "https://taotaoedu.ltd/assets/images/courses/$f.jpg")
  chk "assets/images/courses/$f.jpg" "$code" "200"
done

echo ""
echo "【3】市场 API（未登录）"
code=$(curl -s -o /dev/null -w "%{http_code}" "https://taotaoedu.ltd/api/market/courses"); chk "GET /api/market/courses" "$code" "200"
code=$(curl -s -o /dev/null -w "%{http_code}" "https://taotaoedu.ltd/api/market/meta"); chk "GET /api/market/meta" "$code" "200"

echo ""
echo "【4】付费墙（未登录不得泄露课时）"
LEAK=$(curl -s "https://taotaoedu.ltd/api/market/courses/deep-learning-special" | python3 -c "
import json,sys
d=json.load(sys.stdin)
print('LEAK' if d.get('lessons') is not None else 'OK')
")
chk "访客访问付费课详情 lessons=null" "$LEAK" "OK"

LEAK=$(curl -s "https://taotaoedu.ltd/api/market/courses" | python3 -c "
import json,sys
d=json.load(sys.stdin)
bad=[c['slug'] for c in d['items'] if c.get('lessons') is not None]
print('LEAK:'+','.join(bad) if bad else 'OK')
")
chk "访客列表不返回任何课时" "$LEAK" "OK"

echo ""
echo "【5】筛选与排序参数"
for q in "sort=sales" "sort=views" "sort=popular" "price=free" "price=paid" "category=topic" "level=advanced" "tag=深度学习" "q=深度学习"; do
  code=$(curl -s -o /dev/null -w "%{http_code}" --get --data-urlencode "${q#*=}" "https://taotaoedu.ltd/api/market/courses?$(python3 -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "${q#*=}")&$(echo $q | cut -d= -f1)=$(python3 -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "${q#*=}")" 2>/dev/null)
  :
done
# 简化：逐项验证
for pair in "sort:sales" "sort:views" "sort:popular" "price:free" "price:paid" "category:topic" "level:advanced"; do
  k=${pair%%:*}; v=${pair#*:}
  cnt=$(curl -s --get --data-urlencode "$k=$v" "https://taotaoedu.ltd/api/market/courses" | python3 -c "import json,sys;print(json.load(sys.stdin)['total'])")
  echo "    $k=$v → $cnt 门"
done
cnt=$(curl -s --get --data-urlencode "tag=深度学习" "https://taotaoedu.ltd/api/market/courses" | python3 -c "import json,sys;print(json.load(sys.stdin)['total'])")
chk "tag=深度学习 筛选命中" "$cnt" "1"
cnt=$(curl -s --get --data-urlencode "q=深度学习" "https://taotaoedu.ltd/api/market/courses" | python3 -c "import json,sys;print(json.load(sys.stdin)['total'])")
chk "q=深度学习 搜索命中" "$cnt" "1"

echo ""
echo "【6】排序生效"
python3 /var/www/maxkb-course-site/backend/scripts/_check_sort.py

echo ""
echo "【7】元数据维度"
curl -s "https://taotaoedu.ltd/api/market/meta" | python3 -c "
import json,sys
d=json.load(sys.stdin)
s=d['stats']
print(f\"    课程 {s['total_courses']} · 课时 {s['total_lessons']} · 销量 {s['total_sales']} · 浏览 {s['total_views']}\")
print(f\"    免费 {s['free_courses']} · 付费 {s['paid_courses']}\")
print(f\"    分类 {len(d['categories'])} 类 · 标签 {len(d['tags'])} 个 · 难度 {len(d['levels'])} 档\")
"

echo ""
echo "【8】导航入口一致性"
MISSING=""
for f in index.html about.html cases.html courses.html dl-course.html enterprise.html faq.html latest.html membership.html object-detection.html student.html syllabus.html trial.html article.html fde-knowledge.html fde-skills.html fde-jobs.html; do
  grep -q 'href="market.html"' "/var/www/maxkb-course-site/$f" || MISSING="$MISSING $f"
done
chk "17 个页面均有市场入口" "$MISSING" ""

echo ""
echo "【9】商业化案例入口"
for f in market.html cases.html dl-course.html index.html; do
  n=$(grep -c 'case-deep-learning.html' "/var/www/maxkb-course-site/$f")
  chk "$f 含案例链接" "$([ "$n" -gt 0 ] && echo yes || echo no)" "yes"
done

echo ""
echo "【10】身份信息零容忍（新页面不得含院校字样）"
HIT=""
for f in market.html case-deep-learning.html; do
  if grep -qE "广州华商学院|广西师范大学|广师大" "/var/www/maxkb-course-site/$f"; then HIT="$HIT $f"; fi
done
chk "新页面院校字样残留" "$HIT" ""

echo ""
echo "════════ 结果：PASS=$PASS FAIL=$FAIL ════════"
[ "$FAIL" -eq 0 ] && echo "✅ 全部通过" || echo "❌ 存在失败项"
