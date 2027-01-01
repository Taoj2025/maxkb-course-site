/**
 * market.html 前端逻辑 DOM 桩测试
 * 浏览器工具不可用时，用 Node + 轻量 DOM 桩验证前端渲染逻辑。
 */
import fs from 'fs';
import vm from 'vm';

const html = fs.readFileSync('/var/www/maxkb-course-site/market.html', 'utf8');

// 提取 <script> 内联块（最后一个 script）
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const inline = scripts[scripts.length - 1];

// ── 轻量 DOM 桩 ──
class El {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.innerHTML = '';
    this.textContent = '';
    this.className = '';
    this.style = {};
    this.children = [];
    this.classList = {
      _s: new Set(),
      add: (...c) => c.forEach(x => this.classList._s.add(x)),
      remove: (...c) => c.forEach(x => this.classList._s.delete(x)),
      toggle: (c, f) => { if (f === undefined) { this.classList._s.has(c) ? this.classList._s.delete(c) : this.classList._s.add(c); } else { f ? this.classList._s.add(c) : this.classList._s.delete(c); } },
      contains: (c) => this.classList._s.has(c),
    };
    this._attrs = {};
    this._listeners = {};
    this._id = null;
  }
  set innerHTMLVal(v) { this.innerHTML = v; }
  getAttribute(k) { return this._attrs[k] ?? null; }
  setAttribute(k, v) { this._attrs[k] = v; }
  addEventListener(ev, fn) { (this._listeners[ev] ||= []).push(fn); }
  removeEventListener() {}
  querySelector(sel) { return new El(); }
  querySelectorAll(sel) { return []; }
  closest(sel) { return null; }
  get textContentTrim() { return this.textContent; }
}

const els = {};
function getEl(id) {
  if (!els[id]) { els[id] = new El(); els[id]._id = id; }
  return els[id];
}

const store = {};
const ctx = {
  console,
  setTimeout, clearTimeout,
  setInterval, clearInterval,
  document: {
    getElementById: (id) => getEl(id),
    querySelectorAll: (sel) => [],
    querySelector: (sel) => new El(),
    addEventListener: () => {},
    createElement: () => new El(),
  },
  window: {
    MAXKB_CONFIG: { API_BASE: '' },
    MAXKB_API_TOKEN: { get: () => store.token || '', set: (t) => { store.token = t; } },
    api: { logout: () => { store.token = null; } },
    location: { href: '' },
  },
  location: { href: '' },
  localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } },
  fetch: async (url, opts) => {
    store.calls.push({ url, opts });
    const p = String(url);
    if (p.includes('/api/market/meta')) {
      return { status: 200, ok: true, json: async () => ({
        ok: true,
        categories: [{ id: 'course', count: 1 }, { id: 'topic', count: 2 }],
        tags: [{ tag: '深度学习', count: 1 }, { tag: 'RAG', count: 1 }],
        levels: [{ id: 'beginner', name: '入门' }],
        plans: [],
        stats: { total_courses: 4, total_lessons: 31, total_sales: 284, total_views: 8601, free_courses: 2, paid_courses: 2, max_price: 599 },
      }) };
    }
    if (p.includes('/api/market/courses')) {
      return { status: 200, ok: true, json: async () => ({
        ok: true, loggedIn: false, userEmail: null, plan: null, isAdmin: false,
        items: [
          { id: 'c1', slug: 'deep-learning-special', title: '深度学习专题', subtitle: '9章+7实验',
            icon: '🧠', cover_url: 'assets/images/courses/deep-learning.jpg', category: 'topic',
            level: 'intermediate', lessons_count: 9, duration: '16 学时', min_plan: 'standard',
            price: 299, tags: ['深度学习', 'PyTorch'], views: 2860, sales: 86, enrollCount: 86,
            rating: 4.8, ratingCount: 61, description: '9 章讲解 + 7 大实验',
            locked: true, owned: false, paid: false, enrolled: false, progress: 0, lessons: null },
          { id: 'c2', slug: 'maxkb-fde-basic', title: 'MaxKB FDE 教学实战课', subtitle: '9章体系',
            icon: '🎓', cover_url: 'assets/images/courses/maxkb-fde.jpg', category: 'course',
            level: 'beginner', lessons_count: 8, duration: '18 学时', min_plan: 'free',
            price: 0, tags: ['AI 落地'], views: 4180, sales: 152, enrollCount: 152,
            rating: 4.7, ratingCount: 112, description: '主课',
            locked: false, owned: false, paid: false, enrolled: false, progress: 0, lessons: null },
        ], total: 2,
      }) };
    }
    return { status: 200, ok: true, json: async () => ({ ok: true }) };
  },
  Promise, JSON, Math, Date, String, Number, Boolean, Array, Object, Error,
  URLSearchParams, encodeURIComponent, decodeURIComponent,
};
store.calls = [];
ctx.globalThis = ctx;

vm.createContext(ctx);
try {
  vm.runInContext(inline, ctx, { timeout: 10000 });
  console.log('✓ 脚本执行无异常');
} catch (e) {
  console.log('✗ 脚本执行异常:', e.message);
  console.log(e.stack.split('\n').slice(0, 4).join('\n'));
  process.exit(1);
}

// 等待异步加载
await new Promise(r => setTimeout(r, 300));

const statsHtml = getEl('mk-stats').innerHTML;
console.log('统计条渲染:', statsHtml.includes('在售课程') ? '✓ 含指标' : '✗ 缺指标');
console.log('  4 门课程 →', statsHtml.includes('>4<') ? '✓' : '✗ 数值错误');

const gridHtml = getEl('mk-grid').innerHTML;
console.log('卡片网格渲染:', gridHtml.includes('mk-card') ? '✓' : '✗');
console.log('  价格标签 ¥299:', gridHtml.includes('¥299') ? '✓' : '✗');
console.log('  免费标签:', gridHtml.includes('mk-price-free') ? '✓' : '✗');
console.log('  销量展示:', gridHtml.includes('已售') ? '✓' : '✗');
console.log('  评分展示:', gridHtml.includes('★') ? '✓' : '✗');
console.log('  标签:', gridHtml.includes('深度学习') ? '✓' : '✗');
console.log('  封面图:', gridHtml.includes('deep-learning.jpg') ? '✓' : '✗');
console.log('  访客 → 登录查看(付费课):', gridHtml.includes('登录后购买') ? '✓' : '✗');
console.log('  访客 → 免费学习(真免费课):', gridHtml.includes('免费学习') ? '✓' : '✗');
console.log('  免费课标注永久免费:', gridHtml.includes('永久免费') ? '✓' : '✗');

const bannerEl = getEl('mk-banner');
console.log('访客横幅 class:', bannerEl.className.includes('mk-banner-guest') ? '✓ 访客态' : '✗ ' + bannerEl.className);
console.log('  含付费墙说明:', bannerEl.innerHTML.includes('登录后可见完整内容') ? '✓' : '✗');

// 检查 API 调用参数
const listCall = store.calls.find(c => c.url.includes('/api/market/courses?'));
console.log('列表 API 带 sort 参数:', listCall && listCall.url.includes('sort=latest') ? '✓' : '✗');

console.log('\n全部断言完成');
