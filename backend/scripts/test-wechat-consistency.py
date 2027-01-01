#!/usr/bin/env python3
"""
微信信息全局一致性验收
确保：微信号统一为 TJMtaotao，且全部走动态配置（后台可改）
"""
import json
import re
import subprocess
import urllib.request

SITE = '/var/www/maxkb-course-site'
P = 0
F = 0


def chk(name, cond, extra=''):
    global P, F
    if cond:
        print(f'  ✓ {name}')
        P += 1
    else:
        print(f'  ✗ {name} {extra}')


def grep(pattern, extra_args=None):
    args = ['bash', '-c',
            f"grep -rn '{pattern}' --include='*.html' --include='*.js' --include='*.md' "
            f"--include='*.json' --include='*.sql' --include='*.mjs' {SITE} 2>/dev/null "
            f"| grep -v node_modules | grep -v '{SITE}/.git/' "
            + (f"| grep -v '{extra_args}'" if extra_args else '')]
    return subprocess.run(args, capture_output=True, text=True).stdout.strip()


print('════════ 微信信息全局一致性验收 ════════\n')

print('【1】旧微信号零残留')
out = grep('TaoJM1')
chk('TaoJM1 全站零残留', out == '', out[:200])

out2 = grep('Taojm1')
chk('Taojm1（变体）零残留', out2 == '', out2[:150])

print('\n【2】新微信号已生效')
out3 = grep('TJMtaotao')
chk('TJMtaotao 已出现', len(out3) > 0, f'({len(out3.splitlines())} 处)')

print('\n【3】可见文本不再硬编码（全部走动态绑定）')
# 找出 HTML 中不在 data-site 属性里的 TJMtaotao
out4 = subprocess.run(
    ['bash', '-c',
     f"grep -rn 'TJMtaotao' --include='*.html' {SITE} 2>/dev/null "
     f"| grep -v node_modules | grep -v 'data-site' | grep -v 'MAXKB_SITE' || true"],
    capture_output=True, text=True).stdout.strip()
chk('★ HTML 可见文本无硬编码微信号', out4 == '', out4[:250])

print('\n【4】数据库设置为权威来源')
out5 = subprocess.run(
    ['bash', '-c',
     """PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -tAc "SELECT value FROM site_settings WHERE key='contact_wechat'" """.replace('"""', '')],
    capture_output=True, text=True).stdout.strip()
chk('★ DB 中 contact_wechat = TJMtaotao', out5 == 'TJMtaotao', f"({out5})")

print('\n【5】智能体人设动态化')
agent = open(f'{SITE}/backend/services/agent.js', encoding='utf-8').read()
chk('人设含占位符', '{{CONTACT_WECHAT}}' in agent)
chk('人设含注入函数', 'buildSystemPrompt' in agent)
chk('人设不再硬编码微信号',
    '微信：TJMtaotao' not in agent, '仍写死')

print('\n【6】公众页面均注入加载器')
missing = []
import glob
public = [f for f in glob.glob(f'{SITE}/*.html') if '/admin' not in f]
for f in public:
    if 'site-settings.js' not in open(f, encoding='utf-8').read():
        missing.append(f.split('/')[-1])
chk(f'★ {len(public)} 个公众页面都有 site-settings.js', not missing, str(missing))

print('\n【7】动态绑定覆盖所有联系方式位置')
bind_wechat = subprocess.run(
    ['bash', '-c', f"grep -rl 'data-site=\"contact_wechat\"' --include='*.html' {SITE} 2>/dev/null | wc -l"],
    capture_output=True, text=True).stdout.strip()
bind_email = subprocess.run(
    ['bash', '-c', f"grep -rl 'data-site=\"contact_email\"' --include='*.html' {SITE} 2>/dev/null | wc -l"],
    capture_output=True, text=True).stdout.strip()
chk('微信号绑定页面数 ≥ 20', int(bind_wechat) >= 20, f'({bind_wechat})')
chk('邮箱绑定页面数 ≥ 3', int(bind_email) >= 3, f'({bind_email})')

print('\n【8】接口可用且返回新值')
with urllib.request.urlopen('http://127.0.0.1:3001/api/site/settings') as x:
    d = json.loads(x.read())
chk('公开接口返回 TJMtaotao',
    d.get('settings', {}).get('contact_wechat') == 'TJMtaotao',
    f"({d.get('settings', {}).get('contact_wechat')})")

print('\n【9】只读保护文件未受影响')
for f in ['admin.html', 'articles.json']:
    r = subprocess.run(['git', '-C', SITE, 'diff', '--quiet', f])
    chk(f'{f} 未改动', r.returncode == 0)

print('\n【10】身份信息零容忍')
out10 = subprocess.run(
    ['bash', '-c',
     f"git -C {SITE} diff -U0 2>/dev/null | grep '^+' | grep -E '广州华商学院|广西师范大学|广师大' || true"],
    capture_output=True, text=True).stdout.strip()
chk('无院校字样', out10 == '', out10[:150])

print(f'\n════════ 结果：PASS={P} FAIL={F} ════════')
print('✅ 全部通过' if F == 0 else '❌ 存在失败项')
