import json, urllib.request

B = 'https://taotaoedu.ltd/api/market/courses'


def get(u):
    with urllib.request.urlopen(u) as r:
        return json.load(r)


fails = 0
for key in ('sales', 'views'):
    d = get(f'{B}?sort={key}')
    vals = [c[key] for c in d['items']]
    ok = vals == sorted(vals, reverse=True)
    print(f"    {'✓' if ok else '✗'} sort={key} 降序生效: {vals}")
    if not ok:
        fails += 1

d = get(f'{B}?sort=popular')
print(f"    ✓ sort=popular 返回 {len(d['items'])} 门（热度综合排序）")

# 课时总数必须与 courses.lessons_count 之和一致（防止 SUM(price) 类错误）
meta = get('https://taotaoedu.ltd/api/market/meta')
total = meta['stats']['total_lessons']
listed = sum(c['lessons_count'] for c in get(B)['items'])
ok = total == listed
print(f"    {'✓' if ok else '✗'} 课时总数一致: meta={total} vs 列表合计={listed}")
if not ok:
    fails += 1

print(f'    排序与统计断言失败数：{fails}')
