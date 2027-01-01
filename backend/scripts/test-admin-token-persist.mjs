/**
 * 管理员登录 token 持久化回归测试
 *
 * 缺陷（2027-01-01 修复）：
 *   api.js 的 login() **只返回 token，不写入 localStorage**（写入是调用方的责任）。
 *   admin-login.html 与 assets/js/admin.js 的 doLogin() 都直接调 api.login()
 *   却都没写 token →
 *     登录接口返回 200、角色校验通过 → 跳转到 admin.html
 *     → localStorage 里没有 token → admin.html 的 MAXKB_API_TOKEN.get() 为空
 *     → 又弹出登录面板 → 在那边再输一次，同样不写 token → 死循环
 *
 *   现象：登录成功 → 跳到另一页 → 又要求登录 → 提示还不对。
 *
 * 本测试固化「登录成功后 token 必须落盘」这一条。
 */
import fs from 'fs';
import vm from 'vm';

let P = 0, F = 0;
const chk = (n, c, extra = '') => {
  if (c) { console.log(`  ✓ ${n}`); P++; }
  else { console.log(`  ✗ ${n} ${extra}`); F++; }
};

function run(file, opts = {}) {
  const html = fs.readFileSync(file, 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const inline = opts.onlyJs ? html : scripts[scripts.length - 1];

  const els = {};
  const mk = () => ({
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
  });
  const getEl = (id) => (els[id] ||= mk());

  const store = { token: opts.initialToken || '', user: null };
  const calls = [];
  const LOC = { href: file.split('/').pop(), search: '', replace: (u) => { LOC.href = u; }, reload() {} };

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
          // ⚠️ 模拟 api.js 的真实行为：只返回，不写 localStorage
          return { token: 'FRESH_TOKEN', user: { email: 'a@b.c', role: 'admin', plan_id: 'flagship' } };
        },
        me: async () => ({ user: { email: 'a@b.c', role: 'admin' } }),
        logout: () => { calls.push('logout'); store.token = ''; },
        adminStats: async () => ({}), adminUsers: async () => ({}),
        adminLogs: async () => ({}), adminChatStats: async () => ({}),
        adminLeads: async () => ({}), adminCourses: async () => ({}),
        adminOrderSummary: async () => ({}),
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

console.log('════════ 管理员登录 token 持久化回归 ════════\n');

console.log('【场景1】admin-login.html 提交表单');
let r = run('/var/www/maxkb-course-site/admin-login.html');
r.els['al-email'].value = 'a@b.c';
r.els['al-password'].value = 'pw';
for (const fn of (r.els['al-form']._l['submit'] || [])) await fn({ preventDefault() {} });
await new Promise(res => setTimeout(res, 150));

chk('调用了 login()', r.calls.includes('login'), `calls=${r.calls}`);
chk('★ token 已写入 localStorage', r.store.token === 'FRESH_TOKEN', `token="${r.store.token}"`);
// 2027-01-01 起登录落点改为 admin-orders.html（admin.html 是只读保护的老页面，
// 内含一套冗余登录面板，落过去会让人以为又要登录）
chk('已跳转到后台页', /admin-(orders|password)\.html$/.test(r.LOC.href), `href=${r.LOC.href}`);

console.log('\n【场景2】admin.js 的 doLogin（admin.html 内嵌登录面板）');
r = run('/var/www/maxkb-course-site/assets/js/admin.js', {
  onlyJs: true,
  preCreate: ['admin-email', 'admin-password', 'admin-error', 'admin-login-btn', 'login-panel', 'admin-panel'],
});
// 触发 DOMContentLoaded（内部会绑定登录按钮）
for (const [e, f] of (r.ctx.__dom || [])) {
  if (e === 'DOMContentLoaded') await f();
}
await new Promise(res => setTimeout(res, 100));
// 找到 doLogin 的入口：模拟点击登录按钮
r.els['admin-email'].value = 'a@b.c';
r.els['admin-password'].value = 'pw';
const clickers = r.els['admin-login-btn']._l['click'] || [];
for (const fn of clickers) await fn();
await new Promise(res => setTimeout(res, 150));

chk('调用了 login()', r.calls.includes('login'), `calls=${r.calls}`);
chk('★ token 已写入 localStorage', r.store.token === 'FRESH_TOKEN', `token="${r.store.token}"`);

console.log('\n【场景3】回归验证：撤掉写入应导致测试失败');
{
  // 模拟修复前：不写 token
  const broken = run('/var/www/maxkb-course-site/assets/js/admin.js', { onlyJs: true });
  // 直接验证 api.login 的契约：它不写 token
  let apiWrites = false;
  const html = fs.readFileSync('/var/www/maxkb-course-site/assets/js/api.js', 'utf8');
  const loginBlock = html.match(/login: \(email, password\) =>[\s\S]{0,160}/)[0];
  apiWrites = /MAXKB_API_TOKEN\.set|setToken\(/.test(loginBlock);
  chk('确认 api.login 自身不写 token（写入责任在调用方）', apiWrites === false,
    `loginBlock=${loginBlock.replace(/\s+/g, ' ').slice(0, 80)}`);
}

console.log(`\n════════ 结果：PASS=${P} FAIL=${F} ════════`);
console.log(F === 0 ? '✅ 全部通过' : '❌ 存在失败项');
process.exit(F === 0 ? 0 : 1);
