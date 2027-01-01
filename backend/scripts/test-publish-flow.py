#!/usr/bin/env python3
"""
课程发布管理端到端验收
覆盖：状态机流转 / 发布前检查 / 定时发布 / 元信息修改 / 历史审计 / 学员端可见性
"""
import os
import json
import random
import subprocess
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

BASE = 'http://127.0.0.1:3001'
# ⚠️ 2027-01-01：管理员凭据不再硬编码在本文件里（这个仓库是公开的，
#    硬编码口令等于把后台管理权限发布出去）。改为只从环境变量读。
ADM_EMAIL = os.environ.get('ADM_EMAIL', '')
ADM_PASS = os.environ.get('ADM_PASS', '')
if not (ADM_EMAIL and ADM_PASS):
    raise SystemExit('❌ 请先设置 ADM_EMAIL / ADM_PASS 环境变量：\n'
                     '   ADM_EMAIL=... ADM_PASS=... python3 scripts/test-publish-flow.py')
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


def sql(cmd, want_id=False):
    # 执行 SQL；want_id=True 时只返回 UUID（过滤 psql 的 'INSERT 0 1' 等提示行）
    out = subprocess.run(
        ['bash', '-c', f'''PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -tAc "{cmd}"'''],
        capture_output=True, text=True).stdout.strip()
    if want_id:
        for line in out.splitlines():
            line = line.strip()
            if len(line) == 36 and line.count('-') == 4:
                return line
        return ''
    return out


print('════════ 课程发布管理验收 ════════\n')

st, d = req('POST', '/api/auth/login', {'email': ADM_EMAIL, 'password': ADM_PASS})
adm = d.get('token')
chk('管理员登录', bool(adm))

# 用一个测试课程（不动正式课程）
slug = f'pubtest-{random.randint(10000, 99999)}'
course_id = sql(f"""INSERT INTO courses (slug, title, subtitle, description, icon, category, level,
    min_plan, is_published, is_public, publish_status, lessons_count)
    VALUES ('{slug}', '发布测试课', '副标题', '描述', '🧪', 'course', 'beginner',
    'free', TRUE, TRUE, 'draft', 0) RETURNING id;""", want_id=True)
chk('创建测试课程', bool(course_id), f'({course_id})')

print('\n【1】管理列表（含发布状态）')
st, d = req('GET', '/api/admin/courses/manage', t=adm)
chk('列表可读', st == 200, f'({st})')
item = next((c for c in d.get('items', []) if c['id'] == course_id), None)
chk('测试课程在列表中', item is not None)
chk('返回 publishStatus', item and item.get('publishStatus') == 'draft', f"({item.get('publishStatus') if item else ''})")
chk('返回内容完备度', item and 'contentRate' in item, f"({item.get('contentRate') if item else ''})")

print('\n【2】发布前检查（无课时 → 阻断）')
st, d = req('GET', f'/api/admin/courses/manage/{course_id}/checks', t=adm)
chk('检查可读', st == 200, f'({st})')
checks = d.get('checks', [])
chk('返回检查项', len(checks) >= 4, f'({len(checks)})')
chk('★ 无课时时不可发布', d.get('canPublish') is False, f"({d.get('canPublish')})")
no_lesson = next((c for c in checks if c['key'] == 'has_lessons'), None)
chk('has_lessons 检查失败', no_lesson and not no_lesson['passed'])
chk('缺内容为 error 级', no_lesson and no_lesson['severity'] == 'error')

print('\n【3】发布被阻断')
st, d = req('POST', f'/api/admin/courses/manage/{course_id}/publish',
            {'action': 'publish'}, t=adm)
chk('★ 无课时发布返回 400', st == 400, f'({st})')
chk('返回 CHECKS_FAILED', d.get('code') == 'CHECKS_FAILED', f'({d})')
chk('返回阻断原因', len(d.get('blocking', [])) > 0, f"({d.get('blocking')})")

print('\n【4】加课时与内容后再发布')
lesson_id = sql(f"""INSERT INTO course_lessons (course_id, title, description, kind, min_plan, sort_order)
    VALUES ('{course_id}', '测试课时', '说明', 'doc', 'free', 10) RETURNING id;""", want_id=True)
chk('新增课时', bool(lesson_id))
sql(f"""INSERT INTO course_lesson_contents (lesson_id, content_type, content_body)
    VALUES ('{lesson_id}', 'doc', '# 测试正文\n\n内容');""")

st, d = req('GET', f'/api/admin/courses/manage/{course_id}/checks', t=adm)
chk('★ 内容齐备后可发布', d.get('canPublish') is True, f"({d.get('canPublish')})")

st, d = req('POST', f'/api/admin/courses/manage/{course_id}/publish',
            {'action': 'publish'}, t=adm)
chk('发布成功', st == 200, f'({st} {d})')
chk('状态转为 published', d.get('to') == 'published', f"({d.get('to')})")

print('\n【5】学员端可见性')
st, d = req('GET', f'/api/content/course/{slug}')
chk('学员端能看到已发布课程', st == 200, f'({st})')
chk('返回课时', len(d.get('lessons', [])) == 1, f"({len(d.get('lessons', []))})")

print('\n【6】下架 → 学员端不可见')
st, d = req('POST', f'/api/admin/courses/manage/{course_id}/publish',
            {'action': 'unpublish'}, t=adm)
chk('下架成功', st == 200, f'({st})')
chk('状态转为 draft', d.get('to') == 'draft')
st, d = req('GET', f'/api/content/course/{slug}')
chk('★ 下架后学员端 404', st == 404, f'({st})')

print('\n【7】归档与恢复')
st, d = req('POST', f'/api/admin/courses/manage/{course_id}/publish',
            {'action': 'archive'}, t=adm)
chk('归档成功', d.get('to') == 'archived', f"({d.get('to')})")
st, d = req('GET', f'/api/content/course/{slug}')
chk('归档后学员端不可见', st == 404, f'({st})')
st, d = req('POST', f'/api/admin/courses/manage/{course_id}/publish',
            {'action': 'restore'}, t=adm)
chk('恢复成功', d.get('to') == 'published', f"({d.get('to')})")
st, d = req('GET', f'/api/content/course/{slug}')
chk('恢复后学员端可见', st == 200, f'({st})')

print('\n【8】定时发布')
future = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
st, d = req('POST', f'/api/admin/courses/manage/{course_id}/publish',
            {'action': 'schedule', 'publishAt': future, 'note': '定时上线测试'}, t=adm)
chk('设置定时成功', st == 200, f'({st} {d})')
chk('状态转为 scheduled', d.get('to') == 'scheduled', f"({d.get('to')})")

st, d = req('GET', '/api/admin/courses/manage/schedules', t=adm)
sched = [s for s in d.get('items', []) if s['course_id'] == course_id]
chk('定时任务已登记', len(sched) == 1, f'({len(sched)})')
chk('任务动作正确', sched and sched[0]['action'] == 'publish', f"({sched})")
chk('含执行时间', sched and sched[0]['run_at'])

print('\n【9】定时未到点 → 学员不可见')
st, d = req('GET', f'/api/content/course/{slug}')
chk('★ 定时未生效时学员不可见', st == 404, f'({st})')

print('\n【10】执行定时任务（模拟 cron）')
past = (datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat()
sql(f"""UPDATE course_publish_schedule SET run_at='{past}'
    WHERE course_id='{course_id}' AND executed_at IS NULL AND canceled_at IS NULL;""")
r = subprocess.run(['node', '/opt/maxkb-api/backend/scripts/run-publish-schedule.mjs'],
                   capture_output=True, text=True)
chk('cron 脚本执行成功', r.returncode == 0, r.stderr[-200:] if r.returncode else '')
chk('输出含上线记录', 'publish' in r.stdout, f'({r.stdout[-200:]})')

st, d = req('GET', f'/api/content/course/{slug}')
chk('★ 定时执行后学员可见', st == 200, f'({st})')

print('\n【11】取消定时')
st, d = req('POST', f'/api/admin/courses/manage/{course_id}/publish',
            {'action': 'schedule', 'publishAt': future}, t=adm)
chk('再次设置定时', st == 200)
sched = req('GET', '/api/admin/courses/manage/schedules', t=adm)[1].get('items', [])
sid = next((s['id'] for s in sched if s['course_id'] == course_id), None)
if sid:
    st, d = req('DELETE', f'/api/admin/courses/manage/schedules/{sid}', t=adm)
    chk('取消定时成功', st == 200, f'({st})')
    st, d = req('GET', '/api/admin/courses/manage/schedules', t=adm)
    chk('★ 定时列表已清空该任务',
        not any(s['id'] == sid for s in d.get('items', [])), '')

print('\n【12】元信息修改')
st, d = req('PUT', f'/api/admin/courses/manage/{course_id}', {
    'title': '改过的标题', 'subtitle': '新副标题', 'price': 199,
    'min_plan': 'standard', 'level': 'advanced', 'category': 'topic',
    'icon': '🚀', 'cover_url': 'assets/images/courses/deep-learning.jpg',
}, t=adm)
chk('修改成功', st == 200, f'({st} {d})')
chk('标题已更新', d.get('course', {}).get('title') == '改过的标题')
chk('价格已更新', d.get('course', {}).get('price') == 199)
chk('返回变更明细', len(d.get('changed', {})) > 0, f"({list(d.get('changed', {}).keys())})")

print('\n【13】参数校验')
for bad, why in [
    ({'price': -5}, '负价格'),
    ({'category': 'xxx'}, '非法分类'),
    ({'level': 'xxx'}, '非法难度'),
    ({'min_plan': 'xxx'}, '非法门槛'),
]:
    st, d = req('PUT', f'/api/admin/courses/manage/{course_id}', bad, t=adm)
    chk(f'拦截：{why}', st == 400, f'({st})')

print('\n【14】发布历史审计')
st, d = req('GET', f'/api/admin/courses/manage/{course_id}/logs', t=adm)
chk('历史可读', st == 200)
logs = d.get('items', [])
chk('有多条记录', len(logs) >= 5, f'({len(logs)})')
actions = [l['action'] for l in logs]
chk('记录了 publish', 'publish' in actions, f'({actions})')
chk('记录了 unpublish', 'unpublish' in actions)
chk('记录了 schedule', 'schedule' in actions)
chk('记录了 update_meta', 'update_meta' in actions)
chk('含操作者', all(l.get('operator') for l in logs))

print('\n【15】权限隔离')
st, d = req('GET', '/api/admin/courses/manage')
chk('未登录访问 401', st == 401, f'({st})')
email2 = f'pubtest_u_{random.randint(10000, 99999)}@test.com'
req('POST', '/api/auth/register', {'email': email2, 'password': 'Test@123456'})
st, d = req('POST', '/api/auth/login', {'email': email2, 'password': 'Test@123456'})
stu = d.get('token')
st, d = req('GET', '/api/admin/courses/manage', t=stu)
chk('学员访问 403', st == 403, f'({st})')
st, d = req('POST', f'/api/admin/courses/manage/{course_id}/publish',
            {'action': 'unpublish'}, t=stu)
chk('学员不能改发布状态 403', st == 403, f'({st})')

# ── 清理 ──
sql(f"DELETE FROM course_publish_log WHERE course_id='{course_id}';")
sql(f"DELETE FROM course_publish_checks WHERE course_id='{course_id}';")
sql(f"DELETE FROM course_publish_schedule WHERE course_id='{course_id}';")
sql(f"DELETE FROM courses WHERE id='{course_id}';")
sql(f"DELETE FROM users WHERE email='{email2}';")
print('\n  测试数据已清理')

print(f'\n════════ 结果：PASS={P} FAIL={F} ════════')
print('✅ 全部通过' if F == 0 else '❌ 存在失败项')
