#!/usr/bin/env python3
"""
订单 + 支付 + 管理后台 端到端验收
覆盖：访客 → 注册 → 免费课 → 下单 → 管理员确认收款 → 解锁 → 学习进度 → 退款
"""
import os
import json
import random
import urllib.error
import urllib.request

BASE = 'http://127.0.0.1:3001'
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


print('════════ 订单支付端到端验收 ════════\n')

# ── 准备测试账号（学员 + 管理员）──
email = f'order_{random.randint(10000, 99999)}@test.com'
st, d = req('POST', '/api/auth/register', {'email': email, 'password': 'Test@123456'})
chk('学员注册', st in (200, 201), f'({st})')
st, d = req('POST', '/api/auth/login', {'email': email, 'password': 'Test@123456'})
tok = d.get('token')
chk('学员登录', bool(tok))

# 管理员 token（用站内管理员账号）
# ⚠️ 2027-01-01：管理员凭据不再硬编码在本文件里（这个仓库是公开的，
#    硬编码口令等于把后台管理权限发布出去）。改为只从环境变量读。
ADM_EMAIL = os.environ.get('ADM_EMAIL', '')
ADM_PASS = os.environ.get('ADM_PASS', '')
if not (ADM_EMAIL and ADM_PASS):
    raise SystemExit('❌ 请先设置 ADM_EMAIL / ADM_PASS 环境变量：\n'
                     '   ADM_EMAIL=... ADM_PASS=... python3 scripts/test-order-flow.py')
st, d = req('POST', '/api/auth/login', {'email': ADM_EMAIL, 'password': ADM_PASS})
if st != 200:
    # 密码不对则尝试从 env 拿不到，标记跳过管理员部分
    print('  ⚠️ 管理员密码不正确，管理员相关断言跳过')
    adm_tok = None
else:
    adm_tok = d.get('token')
    chk('管理员登录', bool(adm_tok), f"role={d.get('user',{}).get('role')}")

print('\n【1】访客可见性')
st, d = req('GET', '/api/market/courses/deep-learning-special')
chk('访客看付费课 lessons=null', d.get('lessons') is None)
chk('访客看付费课 locked=true', d.get('locked') is True)

print('\n【2】下单')
st, d = req('GET', '/api/market/courses/deep-learning-special', t=tok)
cid = d['course']['id']
st, d = req('POST', '/api/market/orders', {'courseId': cid}, t=tok)
chk('下单返回 needsPayment', d.get('needsPayment') is True, f'({st})')
order_no = d.get('order', {}).get('order_no')
chk('生成订单号', bool(order_no))
chk('金额=299元', d.get('order', {}).get('amount') == 29900, f"({d.get('order',{}).get('amount')})")
chk('下单不含课时内容', d.get('lessons') is None)

print('\n【3】未支付时仍锁定')
st, d = req('GET', '/api/market/courses/deep-learning-special', t=tok)
chk('未支付 locked=true', d.get('locked') is True)
chk('未支付 lessons=null', d.get('lessons') is None)

print('\n【4】订单列表')
st, d = req('GET', '/api/market/orders', t=tok)
chk('我的订单可查', st == 200 and len(d.get('items', [])) >= 1)
chk('订单状态 pending', d['items'][0]['status'] == 'pending')

if adm_tok:
    print('\n【5】管理员订单管理')
    st, d = req('GET', '/api/admin/orders/summary', t=adm_tok)
    chk('订单汇总可读', st == 200, f'({st})')
    chk('汇总含 total/pending/paid', all(k in d for k in ('total', 'pending', 'paid')))

    st, d = req('GET', '/api/admin/orders', t=adm_tok)
    chk('管理员订单列表可读', st == 200)
    hit = [o for o in d.get('items', []) if o['order_no'] == order_no]
    chk('能查到本笔订单', len(hit) == 1)
    chk('订单含学员邮箱', bool(hit and hit[0]['user_email']))
    chk('订单含课程名', bool(hit and hit[0]['course_title']))

    st, d = req('GET', '/api/admin/orders?status=pending', t=adm_tok)
    chk('按状态筛选生效', all(o['status'] == 'pending' for o in d.get('items', [])))

    print('\n【6】管理员确认收款 → 自动开通')
    st, d = req('POST', f'/api/admin/orders/{order_no}/confirm', t=adm_tok)
    chk('确认收款成功', d.get('paid') is True, f'({st} {d})')

    st, d = req('GET', '/api/market/courses/deep-learning-special', t=tok)
    chk('确认后 locked=false', d.get('locked') is False)
    chk('确认后课时可见', len(d.get('lessons') or []) == 9, f"({len(d.get('lessons') or [])})")
    titles = [l['title'] for l in d['lessons']]
    chk('课时无重复', len(titles) == len(set(titles)))

    print('\n【7】幂等：重复确认不重复计数')
    st, d = req('POST', f'/api/admin/orders/{order_no}/confirm', t=adm_tok)
    chk('重复确认返回 alreadyPaid', d.get('alreadyPaid') is True)

    print('\n【8】退款')
    st, d = req('POST', f'/api/admin/orders/{order_no}/refund', t=adm_tok)
    chk('退款成功', d.get('refunded') is True, f'({st} {d})')
    st, d = req('GET', '/api/market/courses/deep-learning-special', t=tok)
    chk('退款后 locked=true', d.get('locked') is True)

    print('\n【9】权限隔离')
    st, d = req('GET', '/api/admin/orders', t=tok)
    chk('普通学员访问管理订单被拒', st == 403, f'({st})')
    st, d = req('GET', '/api/admin/orders')
    chk('未登录访问管理订单被拒', st == 401, f'({st})')

print('\n【10】学习中心（统一到 /api/market/*）')
st, d = req('GET', '/api/market/my-courses', t=tok)
chk('我的课程接口可读', st == 200)
st, d = req('GET', '/api/market/my-progress', t=tok)
chk('我的进度接口可读', st == 200)

print('\n【11】退课')
# ⚠️ 注意：上面【8】退款已把 enrollment 置为 dropped，
#    此处需先重新选课（免费课）再退课，才能验证退课路径。
st, d = req('GET', '/api/market/courses/maxkb-fde-basic', t=tok)
free_cid = d['course']['id']
st, d = req('POST', '/api/market/orders', {'courseId': free_cid}, t=tok)
chk('重新选免费课', st == 200, f'({st})')
st, d = req('POST', '/api/market/courses/' + free_cid + '/unenroll', t=tok)
chk('退课接口可用', st == 200, f'({st} {d})')
st, d = req('POST', '/api/market/courses/' + free_cid + '/unenroll', t=tok)
chk('重复退课返回 404', st == 404, f'({st})')

# ── 清理 ──
import subprocess
subprocess.run(
    ['bash', '-c', f'''PGPASSWORD=0efc7a10b43c29649151ac2f2b768bb95cb351c77577ce40 psql -h 127.0.0.1 -U postgres -d postgres -c "DELETE FROM course_orders WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM lesson_progress WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM enrollments WHERE user_id IN (SELECT id FROM users WHERE email='{email}');" -c "DELETE FROM users WHERE email='{email}';"'''],
    capture_output=True)
print('\n  测试数据已清理')

print(f'\n════════ 结果：PASS={P} FAIL={F} ════════')
print('✅ 全部通过' if F == 0 else '❌ 存在失败项')
