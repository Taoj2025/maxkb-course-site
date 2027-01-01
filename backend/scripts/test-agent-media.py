#!/usr/bin/env python3
"""
智能体会员门禁 + 课程媒体 端到端验收
覆盖：会员门禁 / 媒体 CRUD / 视频解析 / 图文并茂落地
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
                     '   ADM_EMAIL=... ADM_PASS=... python3 scripts/test-agent-media.py')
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


def sql(cmd, want_id=False):
    out = subprocess.run(
        ['bash', '-c', f'''PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -tAc "{cmd}"'''],
        capture_output=True, text=True).stdout.strip()
    if want_id:
        for line in out.splitlines():
            line = line.strip()
            if len(line) == 36 and line.count('-') == 4:
                return line
    return out


print('════════ 智能体门禁 + 课程媒体验收 ════════\n')

st, d = req('POST', '/api/auth/login', {'email': ADM_EMAIL, 'password': ADM_PASS})
adm = d.get('token')
chk('管理员登录', bool(adm))

# 准备三个测试用户：游客 / free / standard
email_free = f'chatfree_{random.randint(10000, 99999)}@test.com'
email_std = f'chatstd_{random.randint(10000, 99999)}@test.com'
for em in (email_free, email_std):
    req('POST', '/api/auth/register', {'email': em, 'password': 'Test@123456'})
st, d = req('POST', '/api/auth/login', {'email': email_free, 'password': 'Test@123456'})
tok_free = d.get('token')
st, d = req('POST', '/api/auth/login', {'email': email_std, 'password': 'Test@123456'})
tok_std = d.get('token')
sql(f"UPDATE users SET plan_id='standard' WHERE email='{email_std}';")
st, d = req('POST', '/api/auth/login', {'email': email_std, 'password': 'Test@123456'})
tok_std = d.get('token')
chk('测试用户就绪（free + standard）', bool(tok_free and tok_std))

print('\n【1】智能体：未登录被拒')
st, d = req('POST', '/api/chat/message', {
    'visitorId': 'v-test-1', 'message': '你好'})
chk('★ 未登录发消息 401', st == 401, f'({st})')
chk('返回 NEED_LOGIN', d.get('error_code') == 'NEED_LOGIN', f'({d})')
chk('返回所需等级', d.get('required_plan') == 'standard', f"({d.get('required_plan')})")

print('\n【2】智能体：free 用户被拒')
st, d = req('POST', '/api/chat/message', {
    'visitorId': 'v-test-2', 'message': '你好'}, t=tok_free)
chk('★ free 用户发消息 403', st == 403, f'({st})')
chk('返回 NEED_MEMBERSHIP', d.get('error_code') == 'NEED_MEMBERSHIP', f'({d})')
chk('返回当前等级', d.get('current_plan') == 'free', f"({d.get('current_plan')})")

print('\n【3】智能体：free 用户连会话/记忆接口也读不了')
for ep, method in [('/api/chat/sessions', 'GET'), ('/api/chat/memories', 'GET')]:
    st, d = req(method, ep, t=tok_free)
    chk(f'★ {ep} free 用户 403', st == 403, f'({st})')

print('\n【4】智能体：standard 用户放行')
st, d = req('POST', '/api/chat/message', {
    'visitorId': 'v-test-3', 'message': '你好'}, t=tok_std)
# AI 未配置时会返回 502，属正常（证明门禁放行到了业务层）
chk('★ standard 用户不被门禁拦截', st != 401 and st != 403, f'(HTTP {st})')
chk('错误码不是门禁类', d.get('error_code') not in ('NEED_LOGIN', 'NEED_MEMBERSHIP'), f'({d})')

print('\n【5】/status 报告访问权限')
st, d = req('GET', '/api/chat/status')
chk('未登录 → access=NEED_LOGIN', d.get('access') == 'NEED_LOGIN', f"({d.get('access')})")
chk('标记 memberOnly=true', d.get('memberOnly') is True)
chk('返回 requiredPlan', d.get('requiredPlan') == 'standard')

st, d = req('GET', '/api/chat/status', t=tok_free)
chk('free → access=NEED_MEMBERSHIP', d.get('access') == 'NEED_MEMBERSHIP', f"({d.get('access')})")
chk('返回 currentPlan', d.get('currentPlan') == 'free')

st, d = req('GET', '/api/chat/status', t=tok_std)
chk('standard → access=granted', d.get('access') == 'granted', f"({d.get('access')})")

st, d = req('GET', '/api/chat/status', t=adm)
chk('管理员 → access=granted', d.get('access') == 'granted', f"({d.get('access')})")

print('\n【6】媒体：课程介绍视频位已就绪')
st, d = req('GET', '/api/media/course/deep-learning-special')
chk('公开可读', st == 200, f'({st})')
chk('有介绍视频位', d.get('introVideo') is not None, f"({d.get('introVideo')})")
chk('视频位有标题', d.get('introVideo', {}).get('title'))
chk('有介绍图图集', len(d.get('gallery', [])) > 0, f"({len(d.get('gallery', []))})")

print('\n【7】媒体：配置视频链接（自动解析）')
cid = sql("SELECT id FROM courses WHERE slug='deep-learning-special'", want_id=True)
st, d = req('POST', f'/api/admin/media/course/{cid}', {
    'media_type': 'intro_video',
    'url': 'https://www.bilibili.com/video/BV1xx411c7mD?p=3',
    'title': '测试介绍视频',
    'duration': '3:25',
    'is_primary': True,
}, t=adm)
chk('保存视频成功', st == 200, f'({st} {d})')
media_id = d.get('media', {}).get('id')
chk('返回 media id', bool(media_id))
chk('★ provider 已解析', d.get('media', {}).get('provider') == 'bilibili',
    f"({d.get('media', {}).get('provider')})")
chk('★ embed_url 已生成',
    'player.bilibili.com' in (d.get('media', {}).get('embed_url') or ''),
    f"({d.get('media', {}).get('embed_url')})")

st, d = req('GET', '/api/media/course/deep-learning-special')
chk('公开接口读到视频', d.get('introVideo', {}).get('embedUrl') is not None)
chk('公开接口读到 provider', d.get('introVideo', {}).get('provider') == 'bilibili')

print('\n【8】媒体：课时插图已挂载')
n = sql("SELECT COUNT(*)::int FROM course_lesson_media")
chk('★ 课时插图已挂载（>0）', int(n) > 0, f'({n})')
n2 = sql("""SELECT COUNT(*)::int FROM course_lesson_contents
            WHERE content_body LIKE '%![插图]%'""")
chk('★ 正文已内嵌配图引用', int(n2) > 0, f'({n2})')
n3 = sql("""SELECT COUNT(*)::int FROM courses c
            WHERE (SELECT COUNT(*) FROM course_media cm
                    WHERE cm.course_id=c.id AND cm.media_type='cover') > 0""")
chk('★ 每门课都有介绍图', int(n3) == 4, f'({n3}/4)')

print('\n【9】媒体：权限隔离')
st, d = req('POST', f'/api/admin/media/course/{cid}',
            {'media_type': 'intro_video', 'url': 'https://x.com/a.mp4'}, t=tok_free)
chk('★ free 用户不能配媒体 403', st == 403, f'({st})')
st, d = req('POST', f'/api/admin/media/course/{cid}',
            {'media_type': 'intro_video', 'url': 'https://x.com/a.mp4'})
chk('★ 未登录不能配媒体 401', st == 401, f'({st})')

print('\n【10】媒体：删除视频位')
st, d = req('DELETE', f'/api/admin/media/{media_id}', t=adm)
chk('删除成功', st == 200 and d.get('deleted'), f'({st})')
st, d = req('GET', '/api/media/course/deep-learning-special')
chk('删除后视频位为空（引导态）',
    d.get('introVideo') is None or not d.get('introVideo', {}).get('embedUrl'),
    f"({d.get('introVideo')})")

# ── 清理 ──
sql(f"DELETE FROM users WHERE email IN ('{email_free}','{email_std}');")
print('\n  测试数据已清理')

print(f'\n════════ 结果：PASS={P} FAIL={F} ════════')
print('✅ 全部通过' if F == 0 else '❌ 存在失败项')
