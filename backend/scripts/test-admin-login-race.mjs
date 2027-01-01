/**
 * admin-login.html 竞态回归测试
 *
 * 缺陷（2027-01-01 修复）：页面加载即发 me() 探测。
 * 若用户在 me() 返回前提交表单 →
 *   login() 成功写入新 token → 随后 me() 返回 role=user → logout() 抹掉新 token
 *   → 跳转 admin.html 时已无 token → 又被弹回登录页 → 死循环且无错误提示。
 *
 * 本测试固化该场景，确保修复不回退。
 */
import fs from 'fs';
import vm from 'vm';

const html = fs.readFileSync('/var/www/maxkb-course-site/admin-login.html', 'utf8');
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).pop();

let P = 0, F = 0;
const chk = (n, c, extra = '') => {
  if (c) { console.log(`  ✓ ${n}`); P++; }
  else { console.log(`  ✗ ${n} ${extra}`); F++; }
};

function build(opts) {
  const els = {};
  const LOC = { href: 'admin-login.html', search: '', replace: (u) => { LOC.href = u; } };
  let token = opts.initialToken || '';
  const order = [];
  const calls = { login: 0, me: 0, logout: 0 };

  const mk = () => ({
    innerHTML: '', textContent: '', value: '', style: {}, className: '', _l: {},
    addEventListener(e, f) { (this._l[e] ||= []).push(f); },
    removeEventListener() {},
    getAttribute() { return null; },
    setAttribute() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    focus() {},
  });

  const ctx = {
    console: { log: () => {}, warn: () => {}, error: () => {} },
    setTimeout, clearTimeout, setInterval, clearInterval,
    document: {
      getElementById: (id) => (els[id] ||= mk()),
      querySelectorAll: () => [], querySelector: () => null,
      addEventListener() {}, createElement: () => mk(), dispatchEvent() {},
    },
    window: {
      MAXKB_CONFIG: { API_BASE: '' },
      MAXKB_API_TOKEN: {
        get: () => token,
        set: (t) => { token = t; order.push('setToken'); },
        clear: () => {},
      },
      MAXKB_API_USER: { get: () => null, set: () => {} },
      api: {
        me: async () => {
          calls.me++;
          await new Promise(r => setTimeout(r, opts.meDelay || 0));
          return { user: opts.meUser };
        },
        login: async (e, p) => {
          calls.login++;
          const t = 'NEW_TOKEN';
          token = t;
          order.push('login');
          return { token: t, user: { email: e, role: opts.loginRole || 'admin' } };
        },
        logout: () => { calls.logout++; token = null; order.push('logout'); },
      },
      location: LOC,
    },
    location: LOC,
    localStorage: { getItem: () => token, setItem: () => {}, removeItem: () => { token = null; } },
    fetch: async () => ({ status: 200, ok: true, json: async () => ({ ok: true }) }),
    Promise, JSON, Math, Date, String, Number, Boolean, Array, Object, Error,
    URLSearchParams, encodeURIComponent, decodeURIComponent,
    CustomEvent: class { constructor() {} },
    alert: () => {}, confirm: () => true,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(inline, ctx, { timeout: 5000 });
  ['al-email', 'al-password', 'al-form', 'al-error', 'al-submit'].forEach(id => (els[id] ||= mk()));
  return { els, ctx, LOC, getToken: () => token, order, calls };
}

console.log('════════ admin-login 竞态回归测试 ════════\n');

console.log('【场景1】旧学员 token 在手，me() 慢响应，用户快速提交表单');
let t = build({
  initialToken: 'STALE',
  meDelay: 400,
  meUser: { role: 'user', email: 'student@x.com' },
  loginRole: 'admin',
});
await new Promise(r => setTimeout(r, 60));
t.els['al-email'].value = '2949465671@qq.com';
t.els['al-password'].value = 'pw';
for (const fn of (t.els['al-form']._l['submit'] || [])) await fn({ preventDefault() {} });
await new Promise(r => setTimeout(r, 600));

chk('登录成功', t.calls.login === 1);
chk('新 token 未被 logout 抹掉', t.getToken() !== null, `token=${t.getToken()}`);
chk('未发生误 logout', t.calls.logout === 0, `logout=${t.calls.logout}`);
chk('已跳转后台', /admin-(orders|password)\.html$/.test(t.LOC.href), `href=${t.LOC.href}`);

console.log('\n【场景2】已有管理员 token，me() 立即返回 admin → 自动进后台');
t = build({
  initialToken: 'ADMIN_TOKEN',
  meDelay: 0,
  meUser: { role: 'admin', email: '2949465671@qq.com' },
});
await new Promise(r => setTimeout(r, 250));
chk('自动跳转后台页', /admin-(orders|password)\.html$/.test(t.LOC.href), `href=${t.LOC.href}`);
chk('未误清 token', t.getToken() !== null);

console.log('\n【场景3】已有普通学员 token，me() 返回 user → 清会话并停留');
t = build({
  initialToken: 'STUDENT_TOKEN',
  meDelay: 0,
  meUser: { role: 'user', email: 'student@x.com' },
});
await new Promise(r => setTimeout(r, 250));
chk('普通学员 token 被清', t.getToken() === null);
chk('未跳转后台', !t.LOC.href.includes('admin.html'));

console.log('\n【场景4】普通用户账号尝试登录 → 拒绝并提示角色');
t = build({ initialToken: '', meDelay: 0, meUser: null, loginRole: 'user' });
await new Promise(r => setTimeout(r, 50));
t.els['al-email'].value = 'student@x.com';
t.els['al-password'].value = 'pw';
for (const fn of (t.els['al-form']._l['submit'] || [])) await fn({ preventDefault() {} });
await new Promise(r => setTimeout(r, 150));
chk('提示不是管理员', t.els['al-error'].textContent.includes('不是管理员'));
chk('未放行到后台', !t.LOC.href.includes('admin.html'));
chk('已清理会话', t.getToken() === null);

console.log('\n【场景5】无 token 冷启动 → 不发 me() 请求');
t = build({ initialToken: '', meDelay: 0, meUser: null });
await new Promise(r => setTimeout(r, 200));
chk('未调用 me()', t.calls.me === 0, `me=${t.calls.me}`);
chk('停留在登录页', t.LOC.href.includes('admin-login.html'));

console.log(`\n════════ 结果：PASS=${P} FAIL=${F} ════════`);
console.log(F === 0 ? '✅ 全部通过' : '❌ 存在失败项');
process.exit(F === 0 ? 0 : 1);
