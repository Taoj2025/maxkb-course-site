/**
 * 管理员入口全链路回归测试
 *
 * 覆盖：
 *   1. token 持久化（登录后必须落盘，否则会话从未建立 → 死循环）
 *   2. 登录落点（不应落到带冗余登录面板的老 admin.html）
 *   3. next 白名单回跳（会话失效后能回到来源页，且防开放重定向）
 *   4. 非管理员不得进入后台
 *   5. 退出登录清 token
 */
import fs from 'fs';
import vm from 'vm';

let P = 0, F = 0;
const chk = (n, c, extra = '') => {
  if (c) { console.log(`  ✓ ${n}`); P++; }
  else { console.log(`  ✗ ${n} ${extra}`); F++; }
};

function mk() {
  return {
    innerHTML: '', textContent: '', value: '', className: '', style: { display: '' },
    _l: {}, _attrs: {},
    addEventListener(e, f) { (this._l[e] ||= []).push(f); },
    removeEventListener() {},
    getAttribute(k) { return this._attrs[k] ?? null; },
    setAttribute(k, v) { this._attrs[k] = v; },
    querySelector() { return mk(); },
    querySelectorAll() { return []; },
    closest() { return null; },
    focus() {},
  };
}

function run(file, opts = {}) {
  const html = fs.readFileSync(file, 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const inline = opts.onlyJs ? html : scripts[scripts.length - 1];

  const els = {};
  const getEl = (id) => (els[id] ||= mk());
  const store = { token: opts.initialToken || '', user: null };
  const calls = [];
  const LOC = {
    href: file.split('/').pop(),
    search: opts.search || '',
    replace(u) { LOC.href = u; LOC.replaced = u; },
    reload() {},
  };

  const ctx = {
    console: { log() {}, warn() {}, error() {} },
    setTimeout, clearTimeout, setInterval, clearInterval,
    document: {
      getElementById: getEl,
      querySelectorAll: () => [],
      querySelector: () => null,
      addEventListener: (e, f) => { (ctx.__dom ||= []).push([e, f]); },
      createElement: () => mk(),
      dispatchEvent() {},
    },
    window: {
      MAXKB_CONFIG: { API_BASE: '' },
      MAXKB_API_TOKEN: {
        get: () => store.token,
        set: (t) => { store.token = t; calls.push('setToken'); },
        clear: () => { store.token = ''; calls.push('clearToken'); },
      },
      MAXKB_API_USER: {
        get: () => store.user,
        set: (u) => { store.user = u; calls.push('setUser'); },
      },
      api: {
        login: async () => {
          calls.push('login');
          return { token: 'FRESH_TOKEN', user: { email: 'a@b.c', role: opts.role || 'admin', plan_id: 'flagship' } };
        },
        me: async () => {
          calls.push('me');
          if (opts.meThrows) { const e = new Error('unauthorized'); e.status = 401; throw e; }
          return { user: { email: 'a@b.c', role: opts.meRole || 'admin' } };
        },
        logout: () => { calls.push('logout'); store.token = ''; },
        adminStats: async () => ({}), adminUsers: async () => ({}),
        adminLogs: async () => ({}), adminChatStats: async () => ({}),
        adminLeads: async () => ({}), adminCourses: async () => ({}),
        adminOrderSummary: async () => ({}),
        adminPasswordUsers: async () => ({ items: [] }),
      },
      location: LOC,
    },
    location: LOC,
    localStorage: {
      getItem: () => store.token,
      setItem: () => {},
      removeItem: () => { store.token = ''; },
    },
    fetch: async () => ({ status: 200, ok: true, json: async () => ({ ok: true, items: [] }) }),
    Promise, JSON, Math, Date, String, Number, Boolean, Array, Object, Error,
    URLSearchParams, encodeURIComponent, decodeURIComponent,
    CustomEvent: class { constructor() {} },
    alert: () => {}, confirm: () => true,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(inline, ctx, { timeout: 5000 });
  (opts.preCreate || []).forEach((id) => getEl(id));
  return { els, ctx, store, calls, LOC, getEl };
}

const LOGIN = '/var/www/maxkb-course-site/admin-login.html';
const AL = ['al-email', 'al-password', 'al-form', 'al-error', 'al-submit'];

console.log('════════ 管理员入口全链路回归 ════════\n');

console.log('【1】登录成功后 token 必须落盘');
let r = run(LOGIN, { preCreate: AL });
r.els['al-email'].value = 'a@b.c';
r.els['al-password'].value = 'pw';
for (const fn of (r.els['al-form']._l['submit'] || [])) await fn({ preventDefault() {} });
await new Promise(res => setTimeout(res, 150));
chk('token 已写入 localStorage', r.store.token === 'FRESH_TOKEN', `token="${r.store.token}"`);

console.log('\n【2】登录落点不是老 admin.html');
chk('落在 admin-orders.html', r.LOC.href.includes('admin-orders.html'), `href=${r.LOC.href}`);
chk('未落到 admin.html', !r.LOC.href.endsWith('admin.html'), `href=${r.LOC.href}`);

console.log('\n【3】next 参数白名单回跳');
r = run(LOGIN, { preCreate: AL, search: '?next=admin-password.html' });
r.els['al-email'].value = 'a@b.c';
r.els['al-password'].value = 'pw';
for (const fn of (r.els['al-form']._l['submit'] || [])) await fn({ preventDefault() {} });
await new Promise(res => setTimeout(res, 150));
chk('合法 next 被采纳', r.LOC.href.includes('admin-password.html'), `href=${r.LOC.href}`);

r = run(LOGIN, { preCreate: AL, search: '?next=https://evil.example.com/x' });
r.els['al-email'].value = 'a@b.c';
r.els['al-password'].value = 'pw';
for (const fn of (r.els['al-form']._l['submit'] || [])) await fn({ preventDefault() {} });
await new Promise(res => setTimeout(res, 150));
chk('★ 非法 next（外部域名）被拒绝', !r.LOC.href.includes('evil.example.com'), `href=${r.LOC.href}`);

r = run(LOGIN, { preCreate: AL, search: '?next=../../etc/passwd' });
r.els['al-email'].value = 'a@b.c';
r.els['al-password'].value = 'pw';
for (const fn of (r.els['al-form']._l['submit'] || [])) await fn({ preventDefault() {} });
await new Promise(res => setTimeout(res, 150));
chk('★ 路径穿越 next 被拒绝', !r.LOC.href.includes('passwd'), `href=${r.LOC.href}`);

console.log('\n【4】非管理员不得放行');
r = run(LOGIN, { preCreate: AL, role: 'user' });
r.els['al-email'].value = 'a@b.c';
r.els['al-password'].value = 'pw';
for (const fn of (r.els['al-form']._l['submit'] || [])) await fn({ preventDefault() {} });
await new Promise(res => setTimeout(res, 150));
chk('提示不是管理员', r.els['al-error'].textContent.includes('不是管理员'));
// 注意：admin-login.html 本身含 'admin-'，不能直接 includes 判断；
//       应判断「是否落到了真正的后台页」（orders / password / admin.html）
const BACKEND_PAGES = ['admin-orders.html', 'admin-password.html', 'admin.html'];
chk('未跳转后台（仍停留登录页）',
  !BACKEND_PAGES.some(pg => r.LOC.href.endsWith(pg)), `href=${r.LOC.href}`);
chk('已清理会话', r.store.token === '');

console.log('\n【5】已有管理员会话直接进后台');
r = run(LOGIN, { preCreate: AL, initialToken: 'EXISTING', meRole: 'admin' });
await new Promise(res => setTimeout(res, 250));
chk('自动跳转后台页', r.LOC.href.includes('admin-orders.html'), `href=${r.LOC.href}`);
chk('未误清 token', r.store.token === 'EXISTING');

console.log('\n【6】失效 token（me() 401）应被清理');
r = run(LOGIN, { preCreate: AL, initialToken: 'STALE', meThrows: true });
await new Promise(res => setTimeout(res, 250));
chk('坏 token 被清除', r.store.token === '', `token="${r.store.token}"`);

console.log('\n【7】后台页面退出登录');
for (const f of ['admin-orders.html', 'admin-password.html']) {
  const rr = run('/var/www/maxkb-course-site/' + f, {
    initialToken: 'T',
    preCreate: ['ao-logout'],
  });
  const clicks = rr.els['ao-logout']._l['click'] || [];
  chk(`${f} 有退出登录按钮`, clicks.length > 0);
  for (const fn of clicks) await fn({ preventDefault() {} });
  chk(`${f} 退出后清 token`, rr.store.token === '', `token="${rr.store.token}"`);
  chk(`${f} 退出后跳登录页`, rr.LOC.href.includes('admin-login.html'), `href=${rr.LOC.href}`);
}

console.log(`\n════════ 结果：PASS=${P} FAIL=${F} ════════`);
console.log(F === 0 ? '✅ 全部通过' : '❌ 存在失败项');
process.exit(F === 0 ? 0 : 1);
