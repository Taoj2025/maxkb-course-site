#!/usr/bin/env python3
"""
用户访问记录端到端验收
覆盖：事件上报 / 游客可记 / 时长累加 / 断点续学 / 权限隔离 / 统计聚合 / 导出
"""
import os
import json
import random
import subprocess
import urllib.error
import urllib.request

BASE = 'http://127.0.0.1:3001'
# ⚠️ 2027-01-01：管理员凭据不再硬编码在本文件里（这个仓库是公开的，
#    硬编码口令等于把后台管理权限发布出去）。改为只从环境变量读。
ADM_EMAIL = os.environ.get('ADM_EMAIL', '')
ADM_PASS = os.environ.get('ADM_PASS', '')
if not (ADM_EMAIL and ADM_PASS):
    raise SystemExit('❌ 请先设置 ADM_EMAIL / ADM_PASS 环境变量：\n'
                     '   ADM_EMAIL=... ADM_PASS=... python3 scripts/test-track-flow.py')
P = 0
F = 0


def req(m, p, b=None, t=None):
    d = json.dumps(b).encode() if b is not None else None
    r = urllib.request.Request(BASE + p, data=d, method=m)
    r.add_header('Content-Type', 'application/json')
    if t:
        r.add_header('Authorization', 'Bearer ' + t)
    try:
        with urllib.request.urlopen(r) as x:
            return x.status, json.loads(x.read().decode())
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, raw


def chk(name, cond, extra=''):
    global P, F
    if cond:
        print(f'  ✓ {name}')
        P += 1
    else:
        print(f'  ✗ {name} {extra}')
        F += 1


print('════════ 访问记录端到端验收 ════════\n')

# 准备
email = f'tracktest_{random.randint(10000, 99999)}@test.com'
req('POST', '/api/auth/register', {'email': email, 'password': 'Test@123456'})
st, d = req('POST', '/api/auth/login', {'email': email, 'password': 'Test@123456'})
student = d.get('token')
st, d = req('POST', '/api/auth/login', {'email': ADM_EMAIL, 'password': ADM_PASS})
adm = d.get('token')
chk('测试账号 + 管理员就绪', bool(student and adm))

# 取一个课时 id
st, d = req('GET', '/api/content/course/deep-learning-special')
lesson = d['lessons'][0]
lesson_id = lesson['id']
course_id = d['course']['id']
chk('取到测试课时', bool(lesson_id))

print('\n【1】事件上报（登录用户）')
st, d = req('POST', '/api/track', {
    'events': [
        {'type': 'page_view', 'meta': {'page': 'market'}},
        {'type': 'content_view', 'courseId': course_id, 'lessonId': lesson_id, 'contentType': 'doc'},
        {'type': 'doc_read', 'courseId': course_id, 'lessonId': lesson_id, 'duration': 30},
    ],
    'context': {'page': 'learn', 'device': 'desktop', 'referrer': 'https://taotaoedu.ltd/student.html'},
}, t=student)
chk('上报成功', st == 200 and d.get('accepted') == 3, f'({st} {d})')

print('\n【2】游客也能记录')
st, d = req('POST', '/api/track', {
    'events': [{'type': 'page_view', 'meta': {'page': 'market'}}],
    'context': {'page': 'index', 'device': 'mobile'},
})
chk('游客上报成功', st == 200 and d.get('accepted') == 1, f'({st} {d})')

print('\n【3】非法事件被拒')
st, d = req('POST', '/api/track', {
    'events': [
        {'type': 'evil_event'},          # 不在白名单
        {'type': 'page_view'},            # 合法
    ],
}, t=student)
chk('非法事件被过滤', st == 200 and d.get('accepted') == 1, f'({st} {d})')

print('\n【4】伪造 lessonId 不写入脏数据')
st, d = req('POST', '/api/track', {
    'events': [{'type': 'content_view', 'lessonId': '00000000-0000-0000-0000-000000000000'}],
}, t=student)
chk('不存在的 lessonId 被忽略（不报错）', st == 200, f'({st})')

print('\n【5】时长累加与断点续学')
for i in range(3):
    req('POST', '/api/track', {
        'events': [{
            'type': 'doc_read', 'courseId': course_id, 'lessonId': lesson_id,
            'duration': 20, 'meta': {'position': f'第{i}段'},
        }],
    }, t=student)

st, d = req('GET', f'/api/track/lesson/{lesson_id}', t=student)
acc = d.get('access') or {}
chk('访问记录已生成', bool(acc), f'({d})')
chk('观看时长已累加', (acc.get('total_seconds') or 0) >= 90, f"({acc.get('total_seconds')})")
chk('访问次数已计数', (acc.get('view_count') or 0) >= 1, f"({acc.get('view_count')})")
chk('★ 断点位置已记录', acc.get('last_position') is not None, f"({acc.get('last_position')})")

print('\n【6】我的访问统计')
st, d = req('GET', '/api/track/me', t=student)
chk('我的统计可读', st == 200, f'({st})')
chk('返回总时长', d.get('stats', {}).get('totalSeconds', 0) >= 90,
    f"({d.get('stats')})")
chk('返回最近流水', len(d.get('items', [])) > 0, f"({len(d.get('items', []))})")

st, d = req('GET', '/api/track/me')
chk('未登录访问我的统计 401', st == 401, f'({st})')

print('\n【7】管理员统计接口')
st, d = req('GET', '/api/admin/track/overview?days=7', t=adm)
chk('总览可读', st == 200, f'({st})')
ov = d.get('overview', {})
chk('返回总事件数', 'totalEvents' in ov, f'({ov})')
chk('返回独立用户数', 'uniqueUsers' in ov)
chk('返回环比', 'deltaPercent' in ov)
print(f"    7 天：事件 {ov.get('totalEvents')} · 用户 {ov.get('uniqueUsers')} · 时长 {ov.get('totalSeconds')}s")

st, d = req('GET', '/api/admin/track/trend?days=14', t=adm)
chk('趋势可读', st == 200)
chk('返回 14 个数据点', len(d.get('items', [])) == 14, f"({len(d.get('items', []))})")
chk('日期连续', len(set(i['date'] for i in d.get('items', []))) == 14)

st, d = req('GET', '/api/admin/track/content?limit=20', t=adm)
chk('内容排行可读', st == 200)
chk('返回内容条目', len(d.get('items', [])) > 0, f"({len(d.get('items', []))})")
chk('★ 返回死角清单', 'coldLessons' in d)
if d.get('items'):
    it = d['items'][0]
    chk('含浏览/完成/完成率', all(k in it for k in ('views', 'completes', 'completionRate')), f'({it})')

st, d = req('GET', '/api/admin/track/users?limit=50', t=adm)
chk('用户明细可读', st == 200)
chk('含本次测试用户', any(u['email'] == email for u in d.get('items', [])), f"({len(d.get('items', []))})")

st, d = req('GET', '/api/admin/track/logs?limit=100', t=adm)
chk('事件流水可读', st == 200)
chk('返回流水条目', len(d.get('items', [])) > 0, f"({len(d.get('items', []))})")

st, d = req('GET', '/api/admin/track/logs?eventType=content_view&limit=50', t=adm)
chk('按事件类型过滤生效',
    all(i['event_type'] == 'content_view' for i in d.get('items', [])), f"({st})")

print('\n【8】CSV 导出')
r = urllib.request.Request(BASE + '/api/admin/track/export?days=30')
r.add_header('Authorization', 'Bearer ' + adm)
with urllib.request.urlopen(r) as x:
    csv = x.read().decode('utf-8')
    ct = x.headers.get('Content-Type', '')
chk('CSV 返回正确类型', 'text/csv' in ct, f'({ct})')
chk('CSV 含表头', '时间,用户邮箱,事件类型' in csv[:200], f'({csv[:80]})')
chk('CSV 含数据行', csv.count('\n') >= 2, f'({csv.count(chr(10))} 行)')

print('\n【9】权限隔离')
st, d = req('GET', '/api/admin/track/overview', t=student)
chk('学员访问总览 403', st == 403, f'({st})')
st, d = req('GET', '/api/admin/track/users')
chk('未登录访问用户明细 401', st == 401, f'({st})')
st, d = req('GET', '/api/admin/track/export')
chk('未登录导出 401', st == 401, f'({st})')

print('\n【10】批量上限保护')
st, d = req('POST', '/api/track', {
    'events': [{'type': 'page_view'} for _ in range(200)],
}, t=student)
chk('单批超限被截断', st == 200 and d.get('accepted') <= 50, f"({d.get('accepted')})")

# ── 清理 ──
subprocess.run(
    ['bash', '-c', f'''PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -c "DELETE FROM access_logs WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM access_daily_stats WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM user_lesson_access WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM users WHERE email='{email}';"'''],
    capture_output=True)
print('\n  测试数据已清理')

print(f'\n════════ 结果：PASS={P} FAIL={F} ════════')
print('✅ 全部通过' if F == 0 else '❌ 存在失败项')
