#!/usr/bin/env python3
"""
修改密码功能端到端验收
覆盖：本人改密 · 弱密码拦截 · 旧密码错误 · token 失效 · 管理员重置 · 审计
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
                     '   ADM_EMAIL=... ADM_PASS=... python3 scripts/test-password-change.py')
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


print('════════ 修改密码端到端验收 ════════\n')

# 准备测试用户
email = f'pwtest_{random.randint(10000, 99999)}@test.com'
old_pw = 'OldPass123'
new_pw = 'NewPass456'

st, d = req('POST', '/api/auth/register', {'email': email, 'password': old_pw})
chk('注册测试账号', st in (200, 201), f'({st}) {d if st not in (200,201) else ""}')
st, d = req('POST', '/api/auth/login', {'email': email, 'password': old_pw})
tok1 = d.get('token')
chk('登录拿到 token', bool(tok1))

# 管理员登录
st, d = req('POST', '/api/auth/login', {'email': ADM_EMAIL, 'password': ADM_PASS})
adm = d.get('token')
chk('管理员登录', bool(adm))

print('\n【1】未登录不能改密')
st, d = req('POST', '/api/auth/change-password', {'oldPassword': old_pw, 'newPassword': new_pw})
chk('未登录返回 401', st == 401, f'({st})')

print('\n【2】弱密码拦截')
for bad, why in [
    ('short1', '少于 8 位'),
    ('abcdefgh', '无数字'),
    ('12345678', '无字母'),
    (old_pw, '与旧密码相同'),
]:
    st, d = req('POST', '/api/auth/change-password',
                {'oldPassword': old_pw, 'newPassword': bad}, t=tok1)
    chk(f'拦截：{why}', st == 400, f'({st} {d.get("error") if isinstance(d, dict) else d})')

print('\n【3】旧密码错误')
st, d = req('POST', '/api/auth/change-password',
            {'oldPassword': 'WrongPass999', 'newPassword': new_pw}, t=tok1)
chk('旧密码错误返回 401', st == 401, f'({st})')
chk('提示旧密码不正确', isinstance(d, dict) and '旧密码' in d.get('error', ''), f'({d})')

print('\n【4】参数校验')
st, d = req('POST', '/api/auth/change-password', {'oldPassword': old_pw}, t=tok1)
chk('缺新密码返回 400', st == 400, f'({st})')
st, d = req('POST', '/api/auth/change-password', {}, t=tok1)
chk('全缺返回 400', st == 400, f'({st})')

print('\n【5】改密成功')
st, d = req('POST', '/api/auth/change-password',
            {'oldPassword': old_pw, 'newPassword': new_pw}, t=tok1)
chk('改密返回 200', st == 200, f'({st} {d})')
tok2 = d.get('token')
chk('返回新 token', bool(tok2))
chk('新 token 与旧 token 不同', tok2 != tok1)

print('\n【6】旧 token 立即失效（核心安全点）')
st, d = req('GET', '/api/auth/me', t=tok1)
chk('旧 token 访问 me() 返回 401', st == 401, f'({st})')
st, d = req('GET', '/api/market/my-courses', t=tok1)
chk('旧 token 访问业务接口返回 401', st == 401, f'({st})')
st, d = req('GET', '/api/auth/me', t=tok2)
chk('新 token 可正常使用', st == 200, f'({st})')

print('\n【7】新密码可登录，旧密码不可登录')
st, d = req('POST', '/api/auth/login', {'email': email, 'password': old_pw})
chk('旧密码登录被拒 401', st == 401, f'({st})')
st, d = req('POST', '/api/auth/login', {'email': email, 'password': new_pw})
chk('新密码登录成功', st == 200, f'({st})')
tok3 = d.get('token')

print('\n【8】审计记录')
st, d = req('GET', '/api/auth/password-history', t=tok3)
chk('变更记录可查', st == 200, f'({st})')
chk('有 1 条 self_change 记录',
    any(i.get('reason') == 'self_change' for i in d.get('items', [])),
    f'({d.get("items")})')

print('\n【9】管理员重置他人密码')
st, d = req('GET', f'/api/admin/password/users?q={email}', t=adm)
chk('管理员可查用户', st == 200, f'({st})')
found = [u for u in d.get('items', []) if u['email'] == email]
chk('能查到目标用户', len(found) == 1)

st, d = req('POST', '/api/admin/password/reset',
            {'email': email, 'newPassword': 'AdminReset789'}, t=adm)
chk('重置成功', st == 200, f'({st} {d})')

st, d = req('GET', '/api/auth/me', t=tok3)
chk('被重置者旧 token 失效', st == 401, f'({st})')

st, d = req('POST', '/api/auth/login', {'email': email, 'password': 'AdminReset789'})
chk('新密码可登录', st == 200, f'({st})')
st, d = req('POST', '/api/auth/login', {'email': email, 'password': new_pw})
chk('重置后旧密码失效', st == 401, f'({st})')

print('\n【10】管理员重置的权限与校验')
st, d = req('POST', '/api/admin/password/reset',
            {'email': email, 'newPassword': 'AdminReset789'}, t=adm)
chk('重置成相同密码被拒', st == 400, f'({st})')
st, d = req('POST', '/api/admin/password/reset',
            {'email': email, 'newPassword': 'short'}, t=adm)
chk('重置弱密码被拒', st == 400, f'({st})')
# ⚠️ tok3 已被【9】的管理员重置置失效（这正是要验证的机制），
#    此处需重新登录拿一个**有效**的学员 token，才能验证「角色权限」而非「token 失效」
st, d = req('POST', '/api/auth/login', {'email': email, 'password': 'AdminReset789'})
student_tok = d.get('token')
chk('学员重新登录拿到有效 token', bool(student_tok))
st, d = req('POST', '/api/admin/password/reset',
            {'email': email, 'newPassword': 'Abc123456'}, t=student_tok)
chk('普通学员无权重置他人密码 403', st == 403, f'({st})')
st, d = req('POST', '/api/admin/password/reset',
            {'email': email, 'newPassword': 'Abc123456'})
chk('未登录不能重置 401', st == 401, f'({st})')

print('\n【11】管理员改自己的密码')
st, d = req('POST', '/api/auth/login', {'email': ADM_EMAIL, 'password': ADM_PASS})
adm2 = d.get('token')
st, d = req('POST', '/api/admin/password/self',
            {'oldPassword': ADM_PASS, 'newPassword': 'short'}, t=adm2)
chk('弱密码被拒', st == 400, f'({st})')
st, d = req('POST', '/api/admin/password/self',
            {'oldPassword': 'WrongOld123', 'newPassword': 'AdminNew456'}, t=adm2)
chk('旧密码错误被拒', st == 401, f'({st})')

print('\n【12】管理员密码不被本次测试改动（未调用真实改密）')
st, d = req('POST', '/api/auth/login', {'email': ADM_EMAIL, 'password': ADM_PASS})
chk('管理员原密码仍有效', st == 200, f'({st})')

# ── 清理 ──
subprocess.run(
    ['bash', '-c', f'''PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -c "DELETE FROM password_changes WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM course_orders WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM lesson_progress WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM enrollments WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM users WHERE email='{email}';"'''],
    capture_output=True)
print('\n  测试数据已清理')

print(f'\n════════ 结果：PASS={P} FAIL={F} ════════')
print('✅ 全部通过' if F == 0 else '❌ 存在失败项')
