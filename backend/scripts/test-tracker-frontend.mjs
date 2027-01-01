/**
 * tracker.js 前端逻辑 DOM 桩测试
 * 验证：批量攒批 / 自动冲刷 / 心跳节流 / 设备识别 / sendBeacon 优先
 */
import fs from 'fs';
import vm from 'vm';

const code = fs.readFileSync('/var/www/maxkb-course-site/assets/js/tracker.js', 'utf8');

let P = 0, F = 0;
const chk = (n, c, extra = '') => {
  if (c) { console.log(`  ✓ ${n}`); P++; }
  else { console.log(`  ✗ ${n} ${extra}`); F++; }
};

const flushed = [];
const beaconBodies = [];
let beaconCalls = 0;
let timers = [];

const ctx = {
  console: { log() {}, warn() {}, error() {} },
  setTimeout: (f) => { timers.push(f); return timers.length; },
  clearTimeout: () => {},
  setInterval: () => 1,
  clearInterval: () => {},
  Blob: class { constructor(a) { this.a = a; } },
  URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} },
  navigator: {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit Mobile',
    // sendBeacon 成功时不走 fetch —— 这里把 body 记下来以便断言
    sendBeacon: (url, blob) => {
      beaconCalls++;
      beaconBodies.push(JSON.parse(blob.a[0]));
      return true;
    },
  },
  document: {
    referrer: 'https://example.com/from',
    visibilityState: 'visible',
    addEventListener() {},
  },
  location: { pathname: '/learn.html', href: 'https://taotaoedu.ltd/learn.html' },
  window: null,   // 下面赋值给 ctx 本身
  fetch: (u, o) => {
    flushed.push({ url: u, body: JSON.parse(o.body) });
    return Promise.resolve({ ok: true });
  },
  Date, JSON, Math, String, Number, Boolean, Object, Array, Promise,
};
ctx.globalThis = ctx;
ctx.window = ctx;
ctx.addEventListener = () => {};
vm.createContext(ctx);
vm.runInContext(code, ctx, { timeout: 5000 });

console.log('════════ tracker.js 前端逻辑测试 ════════\n');

const T = ctx.Tracker;
chk('脚本加载无异常', !!T);

console.log('\n【1】页面浏览事件');
T.page('market');
chk('事件进入队列', T.getQueueSize() === 1, `(${T.getQueueSize()})`);

console.log('\n【2】批量攒批（8 条自动冲刷）');
for (let i = 0; i < 6; i++) T.event('link_click', { i });
chk('未达 8 条时不发送', T.getSentCount() === 0, `(${T.getSentCount()})`);
chk('队列累积到 7', T.getQueueSize() === 7, `(${T.getQueueSize()})`);
T.content('c1', 'l1', 'doc');
chk('第 8 条触发冲刷', T.getSentCount() === 8, `(${T.getSentCount()})`);
chk('队列已清空', T.getQueueSize() === 0, `(${T.getQueueSize()})`);

console.log('\n【3】sendBeacon 优先');
chk('sendBeacon 被调用', beaconCalls >= 1, `(${beaconCalls})`);

console.log('\n【4】心跳节流');
T.heartbeat('doc_read', 10, { lessonId: 'lx' });
const after1 = T.getQueueSize();
T.heartbeat('doc_read', 10, { lessonId: 'lx' });
const after2 = T.getQueueSize();
chk('同类心跳 5 秒内只记一次', after2 === after1, `(${after1} → ${after2})`);
T.heartbeat('doc_read', 10, { lessonId: 'ly' });
chk('不同课时的心跳不互相抑制', T.getQueueSize() === after2 + 1,
  `(${after2} → ${T.getQueueSize()})`);

console.log('\n【5】设备识别');
// 移动端 UA（当前桩是 iPhone）
T.page('x');
T.flush();
const lastCtx = (beaconBodies[beaconBodies.length - 1] || {}).context || {};
chk('context 含 device', !!lastCtx.device, JSON.stringify(lastCtx));
chk('context 含 page', !!lastCtx.page);
chk('context 含 referrer', lastCtx.referrer === 'https://example.com/from');

console.log('\n【6】事件字段完整性');
const lastBody = { body: beaconBodies[beaconBodies.length - 1] || { events: [] } };
const evs = lastBody.body.events || [];
chk('事件含 type', evs.length > 0 && evs.every(e => !!e.type));
chk('事件含 ts 时间戳', evs.length > 0 && evs.every(e => typeof e.ts === 'number'));

console.log(`\n════════ 结果：PASS=${P} FAIL=${F} ════════`);
console.log(F === 0 ? '✅ 全部通过' : '❌ 存在失败项');
process.exit(F === 0 ? 0 : 1);
