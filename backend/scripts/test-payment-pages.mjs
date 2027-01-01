/**
 * pay.html / admin-login.html 前端逻辑 DOM 桩测试
 * 浏览器工具不可用时，用 Node + 轻量 DOM 桩验证前端渲染逻辑。
 */
import fs from 'fs';
import vm from 'vm';

function makeEl(tag = 'DIV') {
  const e = {
    tagName: tag.toUpperCase(), innerHTML: '', textContent: '', className: '', value: '',
    style: {}, children: [], _attrs: {}, _listeners: {},
    classList: {
      _s: new Set(),
      add: (...c) => c.forEach(x => this._s.add(x)),
      remove: (...c) => c.forEach(x => this._s.delete(x)),
      toggle: (c, f) => { f ? this._s.add(c) : this._s.delete(c); },
      contains: (c) => this._s.has(c),
    },
    getAttribute(k) { return this._attrs[k] ?? null; },
    setAttribute(k, v) { this._attrs[k] = v; },
    addEventListener(ev, fn) { (this._listeners[ev] ||= []).push(fn); },
    removeEventListener() {},
    querySelector() { return makeEl(); },
    querySelectorAll() { return []; },
    closest() { return null; },
    focus() {},
    appendChild() {},
  };
  return e;
}

function runScript(file, fetchImpl, opts = {}) {
  const html = fs.readFileSync(file, 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const inline = scripts[scripts.length - 1];

  const els = {};
  const getEl = (id) => (els[id] ||= makeEl());

  const store = { calls: [], token: opts.token || '' };
  const loc = {
    href: '', search: opts.search || '',
    replace: (u) => { loc.href = u; },
  };

  const ctx = {
    console, setTimeout, clearTimeout, setInterval, clearInterval,
    document: {
      getElementById: getEl,
      querySelectorAll: () => [],
      querySelector: () => makeEl(),
      addEventListener: () => {},
      createElement: () => makeEl(),
    },
    window: {
      MAXKB_CONFIG: { API_BASE: '' },
      MAXKB_API_TOKEN: { get: () => store.token, set: (t) => { store.token = t; } },
      MAXKB_API_USER: { get: () => opts.user || null, set: () => {} },
      api: { login: opts.login, me: opts.me, logout: () => { store.token = ''; } },
      location: loc,
      dispatchEvent: () => {},
    },
    location: loc,
    localStorage: { getItem: () => null, setItem: () => {} },
    fetch: fetchImpl,
    Promise, JSON, Math, Date, String, Number, Boolean, Array, Object, Error,
    URLSearchParams, encodeURIComponent, decodeURIComponent,
    alert: () => {}, confirm: () => true,
  };
  store.calls = [];
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(inline, ctx, { timeout: 10000 });
  // 预创建表单元素：脚本只在事件触发时才 getElementById，
  // 测试里需要在触发前赋值，故先建好空元素。
  (opts.preCreate || []).forEach((id) => getEl(id));
  return { els, ctx, store, loc };
}

let P = 0, F = 0;
const chk = (n, c) => { if (c) { console.log(`  ✓ ${n}`); P++; } else { console.log(`  ✗ ${n}`); F++; } };
const wait = (ms = 200) => new Promise(r => setTimeout(r, ms));

// ══════════ pay.html ══════════
console.log('════════ pay.html（支付页）════════');

let r = runScript('/var/www/maxkb-course-site/pay.html',
  async () => ({ status: 200, ok: true, json: async () => ({ items: [] }) }),
  { search: '' });
await wait();
chk('缺订单号时提示', r.els['pay-body'].innerHTML.includes('缺少订单号'));

r = runScript('/var/www/maxkb-course-site/pay.html',
  async () => ({
    status: 200, ok: true,
    json: async () => ({
      items: [{
        order_no: 'MK20270101ABC', amount: 29900, status: 'pending',
        course_title: '深度学习专题', course_slug: 'deep-learning-special',
      }],
    }),
  }),
  { search: '?order=MK20270101ABC', token: 'testtok' });
await wait();
const payHtml = r.els['pay-body'].innerHTML;
chk('待支付页渲染金额 ¥299.00', payHtml.includes('¥299.00'));
chk('待支付页渲染订单号', payHtml.includes('MK20270101ABC'));
chk('待支付页含收款码', payHtml.includes('payment-qr.png'));
chk('待支付页含支付步骤', payHtml.includes('支付步骤'));
chk('待支付页要求备注订单号', payHtml.includes('备注填订单号'));
chk('课程名已渲染', r.els['pay-course-name'].textContent.includes('深度学习专题'));

r = runScript('/var/www/maxkb-course-site/pay.html',
  async () => ({
    status: 200, ok: true,
    json: async () => ({
      items: [{
        order_no: 'MKPAID', amount: 29900, status: 'paid',
        course_title: '深度学习专题', course_slug: 'deep-learning-special',
      }],
    }),
  }),
  { search: '?order=MKPAID', token: 'testtok' });
await wait();
chk('已支付页显示开通成功', r.els['pay-body'].innerHTML.includes('支付成功'));

r = runScript('/var/www/maxkb-course-site/pay.html',
  async () => ({ status: 401, ok: false, json: async () => ({ error: 'unauthorized' }) }),
  { search: '?order=MK123' });
await wait();
chk('未登录提示登录', r.els['pay-body'].innerHTML.includes('请先登录'));

// ══════════ admin-login.html ══════════
console.log('\n════════ admin-login.html（管理员登录）════════');

r = runScript('/var/www/maxkb-course-site/admin-login.html',
  async () => ({ status: 200, ok: true, json: async () => ({ user: { role: 'admin', email: 'a@b.c' } }) }),
  { token: 'tok', me: async () => ({ user: { role: 'admin', email: 'a@b.c' } }) });
await wait();
chk('已有管理员会话直接进后台', /admin-(orders|password)\.html$/.test(r.loc.href), `href=${r.loc.href}`);

r = runScript('/var/www/maxkb-course-site/admin-login.html',
  async () => ({ status: 200, ok: true, json: async () => ({ user: { role: 'user', email: 'a@b.c' } }) }),
  { token: 'tok', me: async () => ({ user: { role: 'user', email: 'a@b.c' } }) });
await wait();
chk('非管理员会话被清掉且不进后台', !/admin-(orders|password|admin)\.html$/.test(r.loc.href), `href=${r.loc.href}`);

// 提交表单：非管理员账号应被拒
r = runScript('/var/www/maxkb-course-site/admin-login.html',
  async () => ({ status: 200, ok: true, json: async () => ({ user: { role: 'user', email: 'x@y.z' } }) }),
  { login: async () => ({ user: { role: 'user', email: 'x@y.z' } }),
    preCreate: ['al-email', 'al-password', 'al-form', 'al-error', 'al-submit'] });
r.els['al-email'].value = 'x@y.z';
r.els['al-password'].value = 'pw';
await wait(50);
for (const fn of (r.els['al-form']._listeners['submit'] || [])) {
  await fn({ preventDefault: () => {} });
}
await wait(150);
chk('非管理员账号登录被拒并提示', r.els['al-error'].textContent.includes('不是管理员'));
chk('非管理员未被放行到后台', !/admin-(orders|password|admin)\.html$/.test(r.loc.href), `href=${r.loc.href}`);

// 管理员账号应放行
r = runScript('/var/www/maxkb-course-site/admin-login.html',
  async () => ({ status: 200, ok: true, json: async () => ({ user: { role: 'admin', email: 'a@b.c' } }) }),
  { login: async () => ({ user: { role: 'admin', email: 'a@b.c' } }),
    preCreate: ['al-email', 'al-password', 'al-form', 'al-error', 'al-submit'] });
r.els['al-email'].value = 'a@b.c';
r.els['al-password'].value = 'pw';
await wait(50);
for (const fn of (r.els['al-form']._listeners['submit'] || [])) {
  await fn({ preventDefault: () => {} });
}
await wait(150);
chk('管理员登录放行到后台', /admin-(orders|password)\.html$/.test(r.loc.href), `href=${r.loc.href}`);

console.log(`\n════════ 结果：PASS=${P} FAIL=${F} ════════`);
console.log(F === 0 ? '✅ 全部通过' : '❌ 存在失败项');
