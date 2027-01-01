#!/usr/bin/env python3
"""
站点设置 + 后台管理能力验收
覆盖：配置读写 / 公开接口 / 未定义项拦截 / 健康自检 / 留资导出 / 微信号全局替换
"""
import os
import json
import re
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
                     '   ADM_EMAIL=... ADM_PASS=... python3 scripts/test-site-settings.py')
SITE = '/var/www/maxkb-course-site'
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


print('════════ 站点设置 + 后台能力验收 ════════\n')

st, d = req('POST', '/api/auth/login', {'email': ADM_EMAIL, 'password': ADM_PASS})
adm = d.get('token')
chk('管理员登录', bool(adm))

print('\n【1】公开读取（前台用，无需登录）')
st, d = req('GET', '/api/site/settings')
chk('公开接口可读', st == 200, f'({st})')
s = d.get('settings', {})
chk('返回微信号', s.get('contact_wechat') == 'TJMtaotao', f"({s.get('contact_wechat')})")
chk('返回邮箱', s.get('contact_email') == '2949465671@qq.com')
chk('返回站点名', bool(s.get('site_name')))
chk('返回功能开关 flags', isinstance(d.get('flags'), dict) and len(d['flags']) > 0, f"({d.get('flags')})")

print('\n【2】后台读取全部')
st, d = req('GET', '/api/site/settings/all', t=adm)
chk('后台接口可读', st == 200, f'({st})')
chk('按分组返回', len(d.get('groups', [])) >= 4, f"({len(d.get('groups', []))} 组)")
groups = [g['key'] for g in d.get('groups', [])]
chk('含 contact 分组', 'contact' in groups, f'({groups})')
chk('含 site 分组', 'site' in groups)
chk('含 feature 分组', 'feature' in groups)

print('\n【3】保存与即时生效')
st, d = req('PUT', '/api/site/settings',
            {'settings': {'contact_note': '测试联系说明 24h 内回复'}}, t=adm)
chk('保存成功', st == 200, f'({st} {d})')
chk('返回更新数量', d.get('updated') == 1, f"({d.get('updated')})")

st, d = req('GET', '/api/site/settings')
chk('★ 公开接口立即读到新值', d.get('settings', {}).get('contact_note') == '测试联系说明 24h 内回复',
    f"({d.get('settings', {}).get('contact_note')})")

# 还原
req('PUT', '/api/site/settings',
    {'settings': {'contact_note': '工作日 9:00-21:00 必回'}}, t=adm)

print('\n【4】未定义项拦截')
st, d = req('PUT', '/api/site/settings',
            {'settings': {'__evil_key__': 'x'}}, t=adm)
chk('★ 未定义 key 被拒 400', st == 400, f'({st})')
chk('返回 unknown 列表', 'unknown' in d, f'({d})')

st, d = req('PUT', '/api/site/settings', {}, t=adm)
chk('空对象被拒 400', st == 400, f'({st})')

print('\n【5】权限隔离')
st, d = req('GET', '/api/site/settings/all')
chk('未登录读后台配置 401', st == 401, f'({st})')
st, d = req('PUT', '/api/site/settings', {'settings': {'contact_wechat': 'x'}})
chk('未登录写配置 401', st == 401, f'({st})')

email = f'settest_{random.randint(10000, 99999)}@test.com' if False else None
import random
email = f'settest_{random.randint(10000, 99999)}@test.com'
req('POST', '/api/auth/register', {'email': email, 'password': 'Test@123456'})
st, d = req('POST', '/api/auth/login', {'email': email, 'password': 'Test@123456'})
stu = d.get('token')
st, d = req('GET', '/api/site/settings/all', t=stu)
chk('学员读后台配置 403', st == 403, f'({st})')
st, d = req('PUT', '/api/site/settings', {'settings': {'contact_wechat': 'x'}}, t=stu)
chk('学员写配置 403', st == 403, f'({st})')

print('\n【6】健康自检')
st, d = req('GET', '/api/site/health', t=adm)
chk('自检可读', st == 200, f'({st})')
chk('返回检查项', len(d.get('checks', [])) >= 6, f"({len(d.get('checks', []))})")
chk('返回通过数', 'passed' in d and 'total' in d)
keys = [c['key'] for c in d.get('checks', [])]
chk('含数据库检查', 'db' in keys, f'({keys})')
chk('含内容完备检查', 'content' in keys)
chk('含订单积压检查', 'orders' in keys)
chk('含定时任务检查', 'schedule' in keys)
for c in d.get('checks', []):
    print(f"    {'✓' if c['passed'] else '⚠'} {c['label']}：{c['message']}")

print('\n【7】留资 CSV 导出（补 12-31 遗留缺口）')
r = urllib.request.Request(BASE + '/api/admin/track/leads-export')
r.add_header('Authorization', 'Bearer ' + adm)
with urllib.request.urlopen(r) as x:
    csv = x.read().decode('utf-8')
    ct = x.headers.get('Content-Type', '')
chk('返回 CSV 类型', 'text/csv' in ct, f'({ct})')
chk('含表头', '姓名' in csv[:120] and '邮箱' in csv[:120], f'({csv[:60]})')

st, d = req('GET', '/api/admin/track/leads-export')
chk('未登录导出 401', st == 401, f'({st})')

print('\n【8】微信号全局替换校验')
out = subprocess.run(
    ['bash', '-c', f"grep -rn 'TaoJM1' --include='*.html' --include='*.js' --include='*.md' --include='*.json' {SITE} 2>/dev/null | grep -v node_modules | grep -v '/.git/' || true"],
    capture_output=True, text=True).stdout.strip()
chk('★ 旧微信号 TaoJM1 零残留', out == '', out[:200])

out2 = subprocess.run(
    ['bash', '-c', f"grep -rl 'TJMtaotao' --include='*.html' {SITE} 2>/dev/null | wc -l"],
    capture_output=True, text=True).stdout.strip()
chk('新微信号已生效', int(out2) > 0, f'({out2} 个文件)')

print('\n【9】动态绑定校验（页面不再硬编码）')
n_bind = subprocess.run(
    ['bash', '-c', f"grep -rc 'data-site=\"contact_wechat\"' {SITE}/*.html 2>/dev/null | grep -v ':0' | wc -l"],
    capture_output=True, text=True).stdout.strip()
chk('有页面使用动态绑定', int(n_bind) > 0, f'({n_bind} 个页面)')

n_inject = subprocess.run(
    ['bash', '-c', f"grep -rl 'site-settings.js' {SITE}/*.html 2>/dev/null | wc -l"],
    capture_output=True, text=True).stdout.strip()
# 公众页面数（admin-* 后台页不需要站点设置，已刻意排除）
import glob as _glob
_public = [f for f in _glob.glob(SITE + '/*.html') if '/admin' not in f]
chk('★ 全部公众页面都已注入 site-settings.js',
    int(n_inject) == len(_public), f'({n_inject}/{len(_public)})')
chk('★ 后台页未注入（避免无谓请求）',
    not any('site-settings.js' in open(f, encoding='utf-8').read()
            for f in _glob.glob(SITE + '/admin-*.html') if not f.endswith('admin-settings.html')))

print('\n【10】只读保护文件未受影响')
for f in ['admin.html', 'articles.json']:
    r2 = subprocess.run(['git', '-C', SITE, 'diff', '--quiet', f])
    chk(f'{f} 未改动', r2.returncode == 0)

# ── 清理 ──
subprocess.run(
    ['bash', '-c', f'''PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -c "DELETE FROM users WHERE email='{email}';"'''],
    capture_output=True)
print('\n  测试数据已清理')

print(f'\n════════ 结果：PASS={P} FAIL={F} ════════')
print('✅ 全部通过' if F == 0 else '❌ 存在失败项')
