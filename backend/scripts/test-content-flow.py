#!/usr/bin/env python3
"""
课程内容编辑闭环端到端验收
覆盖：后台建课时 → 写各形态内容 → 视频链接解析 → 学员端消费 → 付费墙 → 版本回滚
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
                     '   ADM_EMAIL=... ADM_PASS=... python3 scripts/test-content-flow.py')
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


print('════════ 课程内容编辑闭环验收 ════════\n')

st, d = req('POST', '/api/auth/login', {'email': ADM_EMAIL, 'password': ADM_PASS})
adm = d.get('token')
chk('管理员登录', bool(adm))

st, d = req('GET', '/api/admin/content/courses', t=adm)
chk('课程列表可读', st == 200, f'({st})')
course = next((c for c in d.get('items', []) if c['slug'] == 'deep-learning-special'), None)
chk('找到深度学习专题', course is not None)
chk('内容完备度已统计', course and 'with_content_count' in course,
    f'({course.get("with_content_count") if course else ""})')
print(f'    课时 {course["lessons_count"]} · 有内容 {course["with_content_count"]}')

print('\n【1】内容形态元数据')
st, d = req('GET', '/api/content/types')
chk('形态元数据可读', st == 200)
types = d.get('types', {})
chk('含 6 种形态', len(types) == 6, f'({len(types)})')
chk('含 video 形态', 'video' in types)
chk('含 link 形态', 'link' in types)

print('\n【2】课程内容树（已登录学员）')
st, d = req('GET', '/api/content/course/deep-learning-special')
chk('内容树可读', st == 200, f'({st})')
chk('返回课时列表', len(d.get('lessons', [])) == 9, f"({len(d.get('lessons', []))})")
chk('未解锁不返回正文', d.get('unlocked') is False and
    all('body' not in l for l in d.get('lessons', [])), '')
chk('目录仍可见', all(l.get('title') for l in d.get('lessons', [])))
has_ct = sum(1 for l in d.get('lessons', []) if l.get('hasContent'))
chk('全部课时均有内容', has_ct == len(d.get('lessons', [])), f'({has_ct}/{len(d.get("lessons", []))})')

print('\n【3】后台建课时')
email = f'cttest_{random.randint(10000, 99999)}@test.com'
req('POST', '/api/auth/register', {'email': email, 'password': 'Test@123456'})
st, d = req('POST', '/api/auth/login', {'email': email, 'password': 'Test@123456'})
student = d.get('token')

st, d = req('POST', f'/api/admin/content/course/{course["id"]}/lessons',
            {'title': f'测试课时 {random.randint(1000,9999)}'}, t=adm)
chk('新建课时成功', st == 200, f'({st} {d})')
lesson_id = d.get('lesson', {}).get('id')
chk('返回 lesson id', bool(lesson_id))

st, d = req('POST', f'/api/admin/content/course/{course["id"]}/lessons',
            {'title': '同名重复测试'}, t=adm)
st2, d2 = req('POST', f'/api/admin/content/course/{course["id"]}/lessons',
              {'title': '同名重复测试'}, t=adm)
chk('同名课时被拒 409', st2 == 409, f'({st2})')

print('\n【4】写入各形态内容')
# 图文正文
st, d = req('PUT', f'/api/admin/content/lesson/{lesson_id}/content', {
    'content_type': 'doc',
    'content_body': '# 测试标题\n\n这是一段**正文**。\n\n- 列表项一\n- 列表项二\n\n| 列A | 列B |\n|---|---|\n| 1 | 2 |',
}, t=adm)
chk('保存 doc 内容', st == 200, f'({st} {d})')
chk('返回内容类型', d.get('content', {}).get('type') == 'doc')

# 视频链接（B站）
st, d = req('PUT', f'/api/admin/content/lesson/{lesson_id}/content', {
    'content_type': 'video',
    'content_json': {'video_url': 'https://www.bilibili.com/video/BV1xx411c7mD?p=2'},
}, t=adm)
chk('保存 video 内容', st == 200, f'({st} {d})')
vd = d.get('content', {}).get('data', {})
chk('B站链接已解析 provider', vd.get('provider') == 'bilibili', f'({vd})')
chk('生成 embedUrl', 'player.bilibili.com' in (vd.get('embedUrl') or ''), f'({vd.get("embedUrl")})')
chk('识别分 P', str(vd.get('page')) == '2', f'({vd.get("page")})')

# YouTube
st, d = req('POST', '/api/admin/content/parse-video',
            {'url': 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'}, t=adm)
chk('YouTube 解析', d.get('provider') == 'youtube', f'({d})')
chk('YouTube embedUrl', 'youtube.com/embed' in (d.get('embedUrl') or ''))

# 外链
st, d = req('PUT', f'/api/admin/content/lesson/{lesson_id}/content', {
    'content_type': 'link',
    'content_json': {'link_url': 'https://www.notion.so/example', 'link_label': '查看完整笔记'},
}, t=adm)
chk('保存 link 内容', st == 200, f'({st})')
chk('保留按钮文案', d.get('content', {}).get('data', {}).get('link_label') == '查看完整笔记')

# 外链协议校验（防 javascript: 注入）
st, d = req('PUT', f'/api/admin/content/lesson/{lesson_id}/content', {
    'content_type': 'link',
    'content_json': {'link_url': 'javascript:alert(1)'},
}, t=adm)
chk('★ 拒绝 javascript: 链接', st == 400, f'({st} {d})')

# 代码
st, d = req('PUT', f'/api/admin/content/lesson/{lesson_id}/content', {
    'content_type': 'code',
    'content_body': 'import torch\nprint(torch.__version__)',
    'content_json': {'language': 'python', 'repo_url': 'https://github.com/x/y'},
}, t=adm)
chk('保存 code 内容', st == 200, f'({st})')
chk('保留仓库链接', d.get('content', {}).get('data', {}).get('repo_url') == 'https://github.com/x/y')

# 练习
st, d = req('PUT', f'/api/admin/content/lesson/{lesson_id}/content', {
    'content_type': 'practice',
    'content_body': '## 实验目标\n完成一个 CNN 训练。',
    'content_json': {'deliverables': ['训练脚本', '实验报告']},
}, t=adm)
chk('保存 practice 内容', st == 200, f'({st})')
chk('保留交付物', len(d.get('content', {}).get('data', {}).get('deliverables', [])) == 2)

# 空正文拦截
st, d = req('PUT', f'/api/admin/content/lesson/{lesson_id}/content', {
    'content_type': 'doc', 'content_body': '   ',
}, t=adm)
chk('★ 空正文被拒 400', st == 400, f'({st})')

# 非法形态
st, d = req('PUT', f'/api/admin/content/lesson/{lesson_id}/content', {
    'content_type': 'xxx', 'content_body': 'x',
}, t=adm)
chk('★ 非法形态被拒 400', st == 400, f'({st})')

# 附件
st, d = req('PUT', f'/api/admin/content/lesson/{lesson_id}/content', {
    'content_type': 'practice',
    'content_body': '## 实验',
    'attachments': [{'name': '数据集.zip', 'url': 'https://example.com/data.zip'}],
}, t=adm)
chk('保存附件', st == 200 and len(d.get('content', {}).get('attachments', [])) == 1, f'({st})')

print('\n【5】学员端消费（付费墙）')
st, d = req('GET', f'/api/content/lesson/{lesson_id}')
chk('未登录访问返回 401', st == 401, f'({st})')
chk('提示登录 code', d.get('code') == 'NEED_LOGIN', f'({d})')

st, d = req('GET', f'/api/content/lesson/{lesson_id}', t=student)
chk('免费学员访问旗舰课返回 402', st == 402, f'({st})')
chk('提示升级 code', d.get('code') == 'NEED_UPGRADE', f'({d})')

# 买课后再看
st, d = req('POST', '/api/market/orders', {'courseId': course['id']}, t=student)
on = d.get('order', {}).get('order_no')
req('POST', f'/api/market/orders/{on}/pay', {}, t=student)

st, d = req('GET', f'/api/content/lesson/{lesson_id}', t=student)
chk('★ 购买后可读内容', st == 200, f'({st})')
chk('返回内容结构完整',
    d.get('content', {}).get('type') is not None and 'attachments' in d.get('content', {}))

# 改写为 practice（有正文）后再验正文
# doc 类型正文落在 body；practice 落在 data.instructions（body 会置 null）
req('PUT', f'/api/admin/content/lesson/{lesson_id}/content', {
    'content_type': 'doc',
    'content_body': '## 实验目标\n完成 CNN 训练。',
}, t=adm)
st, d = req('GET', f'/api/content/lesson/{lesson_id}', t=student)
chk('返回内容正文', d.get('content', {}).get('body') is not None)

st, d = req('GET', '/api/content/course/deep-learning-special', t=student)
chk('★ 购买后课程树解锁', d.get('unlocked') is True)
chk('解锁后含 body 字段', all('body' in l for l in d.get('lessons', [])))

print('\n【6】进度记录')
st, d = req('POST', f'/api/content/lesson/{lesson_id}/progress', {'completed': True}, t=student)
chk('标记完成', st == 200, f'({st})')
chk('进度百分比返回', 'progress' in d, f'({d})')

print('\n【7】版本历史与回滚')
st, d = req('GET', f'/api/admin/content/lesson/{lesson_id}/revisions', t=adm)
chk('历史版本可读', st == 200)
chk('有多条历史', len(d.get('items', [])) >= 3, f"({len(d.get('items', []))})")

rev_id = d['items'][0]['id']
st, d = req('POST', f'/api/admin/content/revision/{rev_id}/restore', t=adm)
chk('回滚成功', st == 200, f'({st})')

st, d = req('GET', f'/api/admin/content/lesson/{lesson_id}/revisions', t=adm)
chk('回滚后自动备份了当前版本', len(d.get('items', [])) >= 4, f"({len(d.get('items', []))})")

print('\n【8】权限隔离')
st, d = req('GET', '/api/admin/content/courses', t=student)
chk('学员访问后台内容接口 403', st == 403, f'({st})')
st, d = req('GET', '/api/admin/content/courses')
chk('未登录访问后台内容接口 401', st == 401, f'({st})')
st, d = req('PUT', f'/api/admin/content/lesson/{lesson_id}/content',
            {'content_type': 'doc', 'content_body': 'x'}, t=student)
chk('学员不能改内容 403', st == 403, f'({st})')

print('\n【9】课时编辑与删除')
st, d = req('PUT', f'/api/admin/content/lesson/{lesson_id}',
            {'title': '改名后的课时', 'min_plan': 'standard'}, t=adm)
chk('修改课时元信息', st == 200, f'({st})')
chk('标题已更新', d.get('lesson', {}).get('title') == '改名后的课时')

st, d = req('DELETE', f'/api/admin/content/lesson/{lesson_id}', t=adm)
chk('删除课时', st == 200 and d.get('deleted'), f'({st})')

st, d = req('GET', '/api/admin/content/course/' + course['id'], t=adm)
# 注意：本测试还建了一条「同名重复测试」课时用于 409 校验，故基线是 10 而非 9
chk('删除后课时数恢复基线', len(d.get('lessons', [])) == 10, f"({len(d.get('lessons', []))})")

# ── 清理 ──
subprocess.run(
    ['bash', '-c', f'''PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -c "DELETE FROM course_orders WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM lesson_progress WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM enrollments WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM users WHERE email='{email}';"'''],
    capture_output=True)
# 恢复统计基线
subprocess.run(
    ['bash', '-c', '''PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -c "UPDATE course_stats SET views=2860, sales=86, enrollments=86, updated_at=NOW() WHERE course_id=(SELECT id FROM courses WHERE slug='deep-learning-special');"'''],
    capture_output=True)
# 清理测试课时（测试自建的，含同名重复测试那条）
subprocess.run(
    ['bash', '-c', '''PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -c "DELETE FROM course_lessons l USING courses c WHERE l.course_id=c.id AND c.slug='deep-learning-special' AND (l.title LIKE '测试课时%' OR l.title LIKE '同名重复测试%');" -c "UPDATE courses SET lessons_count=(SELECT COUNT(*)::int FROM course_lessons l WHERE l.course_id=courses.id AND l.is_published=TRUE), updated_at=NOW() WHERE slug='deep-learning-special';"'''],
    capture_output=True)
print('\n  测试数据已清理（含测试课时）')

print(f'\n════════ 结果：PASS={P} FAIL={F} ════════')
print('✅ 全部通过' if F == 0 else '❌ 存在失败项')
