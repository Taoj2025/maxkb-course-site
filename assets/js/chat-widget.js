/**
 * 小Q 智能聊天组件
 *
 * 全站可挂载的悬浮聊天窗，能力：
 *   - 对话（走 /api/chat/message，服务端代理 MiniMax，密钥不落前端）
 *   - 会话记忆（服务端 PG，短期 + 长期双层）
 *   - 商业意图识别 → 自动弹出「需求登记」表单
 *   - 留资提交（/api/chat/lead）
 *
 * 设计原则：
 *   1. 失败不伪造 —— AI 不可用时显示明确错误态，不塞一条假回复
 *   2. 访客标识本地存（localStorage），换设备是新访客（隐私友好）
 *   3. 零依赖，纯原生 JS，可被任意页面一行引入
 */

(function () {
  'use strict';

  if (window.__XIAOQ_WIDGET_LOADED__) return;
  window.__XIAOQ_WIDGET_LOADED__ = true;

  const VISITOR_KEY = 'xiaoq_visitor_id';
  const SESSION_KEY = 'xiaoq_session_id';

  // ---------- 访客标识 ----------
  function visitorId() {
    let v = null;
    try { v = localStorage.getItem(VISITOR_KEY); } catch (e) {}
    if (!v) {
      v = 'v_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem(VISITOR_KEY, v); } catch (e) {}
    }
    return v;
  }
  function sessionId() {
    try { return localStorage.getItem(SESSION_KEY) || null; } catch (e) { return null; }
  }
  function setSessionId(sid) {
    try { sid ? localStorage.setItem(SESSION_KEY, sid) : localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  // ---------- API 基址（复用站点 config.js 的策略） ----------
  let apiBaseResolved = null;
  async function apiBase() {
    if (apiBaseResolved !== null) return apiBaseResolved;
    const cfg = window.MAXKB_CONFIG || {};
    const primary = cfg.API_BASE || '';
    const fallback = cfg.API_BASE_FALLBACK || '';
    if (!fallback || fallback === primary) { apiBaseResolved = primary; return primary; }
    try {
      const res = await fetch(primary + '/api/health', { method: 'GET', cache: 'no-store' });
      apiBaseResolved = res.ok ? primary : fallback;
    } catch (e) {
      apiBaseResolved = fallback;
    }
    return apiBaseResolved;
  }

  async function chatApi(path, body) {
    const base = await apiBase();
    const res = await fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) {
      const err = new Error((data && data.error) || ('请求失败 (' + res.status + ')'));
      err.code = (data && data.error_code) || 'HTTP_' + res.status;
      err.status = res.status;
      throw err;
    }
    return data;
  }

  // ---------- 样式 ----------
  const CSS = `
.xq-launcher{position:fixed;right:24px;bottom:88px;width:56px;height:56px;border-radius:50%;
  background:linear-gradient(135deg,#5B2EBF,#3B82F6);color:#fff;border:none;cursor:pointer;z-index:1001;
  box-shadow:0 8px 24px rgba(91,46,191,.35);display:flex;align-items:center;justify-content:center;
  font-size:24px;transition:transform .25s,box-shadow .25s}
.xq-launcher:hover{transform:translateY(-3px) scale(1.04);box-shadow:0 12px 32px rgba(91,46,191,.45)}
.xq-launcher.hidden{display:none}
.xq-panel{position:fixed;right:24px;bottom:156px;width:390px;max-width:calc(100vw - 32px);
  height:600px;max-height:calc(100vh - 200px);background:#fff;border-radius:16px;z-index:1002;
  box-shadow:0 20px 60px rgba(15,23,42,.22);display:none;flex-direction:column;overflow:hidden;
  border:1px solid rgba(15,23,42,.06)}
.xq-panel.open{display:flex}
.xq-lock{padding:34px 26px;text-align:center;color:#334155}
.xq-lock .ic{font-size:40px;margin-bottom:12px}
.xq-lock h3{font-size:16px;font-weight:800;margin:0 0 9px;color:#1E293B}
.xq-lock p{font-size:13px;line-height:1.8;color:#64748B;margin:0 0 18px}
.xq-lock .acts{display:flex;gap:9px;justify-content:center;flex-wrap:wrap}
.xq-lock .btn{display:inline-block;padding:10px 20px;border-radius:9px;font-size:13.5px;font-weight:700;text-decoration:none}
.xq-lock .btn-main{background:linear-gradient(135deg,#5B2EBF,#3B82F6);color:#fff}
.xq-lock .btn-ghost{background:#F1F5F9;color:#334155}
.xq-head{background:linear-gradient(135deg,#5B2EBF,#3B82F6);color:#fff;padding:14px 16px;flex:0 0 auto;
  display:flex;align-items:center;gap:10px}
.xq-head .xq-avatar{width:36px;height:36px;border-radius:10px;background:rgba(255,255,255,.2);
  display:flex;align-items:center;justify-content:center;font-size:19px;flex-shrink:0}
.xq-head .xq-t{flex:1;min-width:0}
.xq-head .xq-t b{display:block;font-size:15px;line-height:1.3}
.xq-head .xq-t span{font-size:11px;opacity:.85}
.xq-head .xq-hbtn{background:rgba(255,255,255,.15);border:none;color:#fff;width:28px;height:28px;
  border-radius:8px;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center}
.xq-head .xq-hbtn:hover{background:rgba(255,255,255,.28)}
.xq-body{flex:1;overflow-y:auto;padding:16px;background:#FAFAFB;display:flex;flex-direction:column;gap:12px}
.xq-msg{max-width:86%;padding:10px 13px;border-radius:14px;font-size:14px;line-height:1.65;
  white-space:pre-wrap;word-break:break-word}
.xq-msg.user{align-self:flex-end;background:linear-gradient(135deg,#5B2EBF,#3B82F6);color:#fff;
  border-bottom-right-radius:4px}
.xq-msg.bot{align-self:flex-start;background:#fff;border:1px solid #E8EAF0;color:#1F2937;
  border-bottom-left-radius:4px;box-shadow:0 1px 3px rgba(15,23,42,.05)}
.xq-msg.bot h1,.xq-msg.bot h2,.xq-msg.bot h3{font-size:15px;margin:8px 0 4px;color:#5B2EBF}
.xq-msg.bot ul,.xq-msg.bot ol{margin:6px 0;padding-left:20px}
.xq-msg.bot li{margin:3px 0}
.xq-msg.bot code{background:#F3F4F6;padding:1px 5px;border-radius:4px;font-size:12.5px;
  font-family:ui-monospace,Menlo,Consolas,monospace}
.xq-msg.bot pre{background:#1F2937;color:#E5E7EB;padding:10px;border-radius:8px;overflow-x:auto;
  font-size:12.5px;line-height:1.5}
.xq-msg.bot pre code{background:none;color:inherit;padding:0}
.xq-msg.bot strong{color:#5B2EBF}
.xq-msg.bot a{color:#3B82F6;text-decoration:underline}
.xq-msg.bot table{border-collapse:collapse;font-size:12.5px;margin:8px 0;width:100%}
.xq-msg.bot th,.xq-msg.bot td{border:1px solid #E8EAF0;padding:5px 7px;text-align:left}
.xq-msg.bot th{background:#F3F4F6}
.xq-msg.bot hr{border:none;border-top:1px solid #E8EAF0;margin:10px 0}
.xq-msg.bot blockquote{margin:8px 0;padding-left:10px;border-left:3px solid #C4B5FD;color:#6B7280}
.xq-msg.err{background:#FEF2F2;border:1px solid #FECACA;color:#B91C1C;align-self:flex-start}
.xq-typing{align-self:flex-start;background:#fff;border:1px solid #E8EAF0;border-radius:14px;
  border-bottom-left-radius:4px;padding:12px 14px;display:flex;gap:4px}
.xq-typing span{width:7px;height:7px;border-radius:50%;background:#C4B5FD;animation:xq-b 1.2s infinite}
.xq-typing span:nth-child(2){animation-delay:.2s}
.xq-typing span:nth-child(3){animation-delay:.4s}
@keyframes xq-b{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-4px)}}
.xq-quick{padding:0 16px 10px;display:flex;gap:6px;flex-wrap:wrap;flex:0 0 auto;background:#FAFAFB}
.xq-quick button{background:#fff;border:1px solid #E8EAF0;color:#5B2EBF;font-size:12px;
  padding:5px 10px;border-radius:14px;cursor:pointer;transition:all .2s}
.xq-quick button:hover{background:#5B2EBF;color:#fff;border-color:#5B2EBF}
.xq-input{flex:0 0 auto;border-top:1px solid #E8EAF0;padding:10px;display:flex;gap:8px;
  align-items:flex-end;background:#fff}
.xq-input textarea{flex:1;border:1px solid #E8EAF0;border-radius:10px;padding:9px 11px;font-size:14px;
  resize:none;max-height:100px;min-height:38px;font-family:inherit;line-height:1.5;outline:none}
.xq-input textarea:focus{border-color:#8B5CF6;box-shadow:0 0 0 3px rgba(139,92,246,.1)}
.xq-input button{width:38px;height:38px;border-radius:10px;border:none;cursor:pointer;flex-shrink:0;
  background:linear-gradient(135deg,#5B2EBF,#3B82F6);color:#fff;font-size:16px;display:flex;
  align-items:center;justify-content:center}
.xq-input button:disabled{opacity:.45;cursor:not-allowed}
.xq-lead{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:1003;display:none;
  align-items:center;justify-content:center;padding:20px}
.xq-lead.open{display:flex}
.xq-lead-box{background:#fff;border-radius:16px;max-width:460px;width:100%;max-height:90vh;
  overflow-y:auto;padding:26px}
.xq-lead-box h3{margin:0 0 4px;font-size:19px;color:#0F172A}
.xq-lead-box .xq-lead-sub{color:#6B7280;font-size:13px;margin-bottom:18px;line-height:1.6}
.xq-lead-box label{display:block;font-size:13px;font-weight:600;color:#334155;margin:12px 0 5px}
.xq-lead-box input,.xq-lead-box textarea,.xq-lead-box select{width:100%;padding:9px 11px;
  border:1px solid #E8EAF0;border-radius:9px;font-size:14px;font-family:inherit;outline:none}
.xq-lead-box input:focus,.xq-lead-box textarea:focus{border-color:#8B5CF6}
.xq-lead-box textarea{min-height:74px;resize:vertical}
.xq-lead-box .xq-lead-row{display:flex;gap:10px}
.xq-lead-box .xq-lead-row>*{flex:1}
.xq-lead-box .xq-lead-actions{display:flex;gap:10px;margin-top:20px}
.xq-lead-box .xq-lead-actions button{flex:1;padding:11px;border-radius:10px;font-size:14px;
  cursor:pointer;border:none;font-weight:600}
.xq-lead-submit{background:linear-gradient(135deg,#5B2EBF,#3B82F6);color:#fff}
.xq-lead-cancel{background:#F3F4F6;color:#334155}
.xq-lead-ok{text-align:center;padding:26px 0}
.xq-lead-ok .xq-ok-icon{font-size:44px;margin-bottom:10px}
.xq-lead-ok h4{margin:0 0 6px;color:#0F172A}
.xq-lead-ok p{color:#6B7280;font-size:13px;margin:0}
@media (max-width:560px){
  .xq-panel{right:8px;left:8px;width:auto;bottom:80px;height:calc(100vh - 110px);max-height:none}
  .xq-launcher{right:16px;bottom:80px}
}
`;

  // ---------- Markdown 渲染（轻量，覆盖常见语法） ----------
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function renderMarkdown(src) {
    let t = escapeHtml(src);
    // 代码块
    const blocks = [];
    t = t.replace(/```(\w*)\n([\s\S]*?)```/g, function (m, lang, code) {
      blocks.push('<pre><code>' + code.replace(/\n$/, '') + '</code></pre>');
      return ' BLOCK' + (blocks.length - 1) + ' ';
    });
    // 行内代码
    t = t.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    // 标题
    t = t.replace(/^###\s+(.+)$/gm, '<h3>$1</h3>');
    t = t.replace(/^##\s+(.+)$/gm, '<h2>$1</h2>');
    t = t.replace(/^#\s+(.+)$/gm, '<h1>$1</h1>');
    // 引用
    t = t.replace(/^&gt;\s+(.+)$/gm, '<blockquote>$1</blockquote>');
    // 分割线
    t = t.replace(/^---+$/gm, '<hr>');
    // 无序列表
    t = t.replace(/^[-*]\s+(.+)$/gm, '<li>$1</li>');
    t = t.replace(/(<li>[\s\S]*?<\/li>)(?!\s*<li>)/g, function (m, g) {
      return '<ul>' + g + '</ul>';
    });
    // 有序列表
    t = t.replace(/^\d+\.\s+(.+)$/gm, '<li>$1</li>');
    // 粗体 / 斜体
    t = t.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    t = t.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    // 链接
    t = t.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    // 段落换行
    t = t.replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>');
    t = '<p>' + t + '</p>';
    t = t.replace(/<p><\/p>/g, '');
    t = t.replace(/ BLOCK(\d+) /g, function (m, i) { return blocks[Number(i)]; });
    return t;
  }

  // ---------- DOM 构建 ----------
  function build() {
    const launcher = document.createElement('button');
    launcher.className = 'xq-launcher';
    launcher.type = 'button';
    launcher.setAttribute('aria-label', '打开小Q智能助手');
    launcher.innerHTML = '🤖';
    launcher.title = '小Q 智能助手';

    const panel = document.createElement('div');
    panel.className = 'xq-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', '小Q 智能助手');
    panel.innerHTML = `
      <div class="xq-head">
        <div class="xq-avatar">🤖</div>
        <div class="xq-t"><b>小Q · 智能助手</b><span>课程导览 / 企业 AI 落地咨询</span></div>
        <button class="xq-hbtn" type="button" data-act="reset" title="新会话">⟳</button>
        <button class="xq-hbtn" type="button" data-act="close" title="关闭">✕</button>
      </div>
      <div class="xq-body" id="xq-body"></div>
      <div class="xq-quick">
        <button type="button" data-q="这个站有什么课程？">有什么课程</button>
        <button type="button" data-q="企业私有化部署怎么收费？">私有化部署报价</button>
        <button type="button" data-q="我想预约一次演示">预约演示</button>
      </div>
      <div class="xq-input">
        <textarea id="xq-ta" rows="1" placeholder="问点什么…（Enter 发送，Shift+Enter 换行）"></textarea>
        <button type="button" id="xq-send" aria-label="发送">↑</button>
      </div>`;

    const lead = document.createElement('div');
    lead.className = 'xq-lead';
    lead.id = 'xq-lead';
    lead.innerHTML = `
      <div class="xq-lead-box">
        <div id="xq-lead-form">
          <h3>需求登记</h3>
          <div class="xq-lead-sub">留下联系方式，小陶老师会在工作日 24 小时内与您联系，给出针对性评估与报价方案。</div>
          <label>您的称呼 *</label>
          <input id="xq-l-name" type="text" maxlength="40" placeholder="如：王工">
          <div class="xq-lead-row">
            <div><label>手机</label><input id="xq-l-phone" type="tel" maxlength="20" placeholder="选填"></div>
            <div><label>邮箱</label><input id="xq-l-email" type="email" maxlength="60" placeholder="选填"></div>
          </div>
          <label>公司 / 团队</label>
          <input id="xq-l-company" type="text" maxlength="60" placeholder="选填">
          <label>需求方向</label>
          <select id="xq-l-intent">
            <option value="企业定制培训">企业定制培训</option>
            <option value="私有化部署">私有化部署</option>
            <option value="系统集成">系统集成</option>
            <option value="技术咨询">技术咨询</option>
            <option value="个人课程学习">个人课程学习</option>
            <option value="其他">其他</option>
          </select>
          <label>补充说明</label>
          <textarea id="xq-l-note" maxlength="600" placeholder="简单描述一下你的场景、团队规模或想解决的问题"></textarea>
          <div class="xq-lead-actions">
            <button type="button" class="xq-lead-cancel" data-act="lead-cancel">再想想</button>
            <button type="button" class="xq-lead-submit" id="xq-lead-submit">提交需求</button>
          </div>
        </div>
        <div class="xq-lead-ok" id="xq-lead-ok" style="display:none">
          <div class="xq-ok-icon">✅</div>
          <h4>已收到</h4>
          <p>小陶老师会在工作日 24 小时内联系您。<br>急事可直接加微信 TJMtaotao</p>
        </div>
      </div>`;

    document.body.appendChild(launcher);
    document.body.appendChild(panel);
    document.body.appendChild(lead);
    return { launcher, panel, lead };
  }

  // ---------- 逻辑 ----------
  let els = null;
  let busy = false;

  function body() { return document.getElementById('xq-body'); }

  function addMsg(text, cls) {
    const div = document.createElement('div');
    div.className = 'xq-msg ' + cls;
    if (cls === 'bot') div.innerHTML = renderMarkdown(text);
    else div.textContent = text;
    body().appendChild(div);
    body().scrollTop = body().scrollHeight;
    return div;
  }
  function addErr(text) {
    const div = document.createElement('div');
    div.className = 'xq-msg err';
    div.textContent = text;
    body().appendChild(div);
    body().scrollTop = body().scrollHeight;
  }
  function showTyping() {
    const d = document.createElement('div');
    d.className = 'xq-typing';
    d.id = 'xq-typing';
    d.innerHTML = '<span></span><span></span><span></span>';
    body().appendChild(d);
    body().scrollTop = body().scrollHeight;
    return d;
  }
  function hideTyping() {
    const t = document.getElementById('xq-typing');
    if (t) t.remove();
  }

  function welcome() {
    body().innerHTML = '';
    addMsg(
      '你好，我是**小Q**，这个教学站的智能助手 🤖\n\n' +
      '我可以帮你：\n' +
      '- 介绍课程体系、专题与学习路径\n' +
      '- 解答 RAG / LangChain / Workflow / MCP 等技术问题\n' +
      '- 提供企业级 AI 落地的方案建议与评估思路\n' +
      '- 登记你的需求，小陶老师亲自对接\n\n' +
      '直接提问就行。', 'bot');
  }

  async function send(text) {
    // 会员门禁二次校验（权限可能已过期/降级）
    if (accessState !== 'granted') {
      await checkAccess();
      if (accessState !== 'granted') { renderLock(); return; }
    }
    if (busy) return;
    const msg = String(text || '').trim();
    if (!msg) return;
    busy = true;
    const sendBtn = document.getElementById('xq-send');
    if (sendBtn) sendBtn.disabled = true;

    addMsg(msg, 'user');
    const ta = document.getElementById('xq-ta');
    if (ta) { ta.value = ''; ta.style.height = 'auto'; }

    const tip = showTyping();
    try {
      const data = await chatApi('/api/chat/message', {
        visitorId: visitorId(),
        sessionId: sessionId(),
        message: msg,
        pagePath: location.pathname,
      });
      hideTyping();
      setSessionId(data.sessionId);
      addMsg(data.reply || '（空回复）', 'bot');
      if (data.commercialIntent) {
        setTimeout(() => openLead(data.sessionId), 600);
      }
    } catch (e) {
      hideTyping();
      // 不伪造回复，明确报错
      if (e.code === 'AI_UPSTREAM_ERROR') {
        addErr('智能体暂时不可用（上游模型未响应），请稍后重试，或直接邮件联系 2949465671@qq.com。');
      } else if (e.code === 'RATE_LIMITED') {
        addErr('对话过于频繁，请稍后再试。');
      } else if (e.code === 'AI_NOT_CONFIGURED') {
        addErr('智能体服务尚未配置完成，请邮件联系 2949465671@qq.com。');
      } else {
        addErr('发送失败：' + (e.message || '网络异常') + '。请稍后重试。');
      }
    } finally {
      busy = false;
      if (sendBtn) sendBtn.disabled = false;
    }
  }

  // ---------- 留资表单 ----------
  function openLead(sid) {
    const box = els.lead;
    box.classList.add('open');
    box.dataset.sid = sid || sessionId() || '';
    document.getElementById('xq-lead-form').style.display = '';
    document.getElementById('xq-lead-ok').style.display = 'none';
    const n = document.getElementById('xq-l-name');
    if (n) setTimeout(() => n.focus(), 100);
  }
  function closeLead() { els.lead.classList.remove('open'); }

  async function submitLead() {
    const btn = document.getElementById('xq-lead-submit');
    const get = id => (document.getElementById(id) || {}).value || '';
    const name = get('xq-l-name').trim();
    const phone = get('xq-l-phone').trim();
    const email = get('xq-l-email').trim();
    if (!name && !phone && !email) {
      alert('请至少填写一项联系方式');
      return;
    }
    btn.disabled = true;
    btn.textContent = '提交中…';
    try {
      await chatApi('/api/chat/lead', {
        visitorId: visitorId(),
        sessionId: els.lead.dataset.sid || sessionId(),
        name, phone, email,
        company: get('xq-l-company').trim(),
        intent: get('xq-l-intent'),
        note: get('xq-l-note').trim(),
        source: 'chat',
      });
      document.getElementById('xq-lead-form').style.display = 'none';
      document.getElementById('xq-lead-ok').style.display = '';
      setTimeout(closeLead, 2600);
    } catch (e) {
      alert('提交失败：' + (e.message || '网络异常'));
    } finally {
      btn.disabled = false;
      btn.textContent = '提交需求';
    }
  }

  // ---------- 会员门禁（2027-01-01）----------
  // 智能体仅会员可用：前端先查 /api/chat/status 拿访问权限，
  // 非会员显示付费墙；后端也有强制门禁（middleware/chat-member.js）。
  let accessState = null;   // 'granted' | 'NEED_LOGIN' | 'NEED_MEMBERSHIP' | null（未探测）

  async function checkAccess() {
    try {
      var t = window.MAXKB_API_TOKEN ? window.MAXKB_API_TOKEN.get() : '';
      var res = await fetch('/api/chat/status', {
        headers: t ? { Authorization: 'Bearer ' + t } : {}
      });
      if (!res.ok) { accessState = 'NEED_LOGIN'; return accessState; }
      var d = await res.json();
      accessState = d.access || 'NEED_LOGIN';
      return accessState;
    } catch (e) {
      accessState = 'NEED_LOGIN';
      return accessState;
    }
  }

  function renderLock() {
    var body = document.getElementById('xq-body');
    if (!body) return;
    var quick = document.querySelector('.xq-quick');
    var input = document.querySelector('.xq-input');
    if (quick) quick.style.display = 'none';
    if (input) input.style.display = 'none';

    var needLogin = accessState === 'NEED_LOGIN';
    body.innerHTML =
      '<div class="xq-lock">' +
        '<div class="ic">' + (needLogin ? '🔐' : '💎') + '</div>' +
        '<h3>' + (needLogin ? '登录后使用智能助手' : '智能助手是会员专属功能') + '</h3>' +
        '<p>' + (needLogin
          ? '小Q 智能助手会记住您的学习进度与关注方向，跨设备不丢失。'
          : '小Q 智能助手可解答课程问题、对比技术选型、协助企业 AI 落地评估。') +
        '<br>体验会员及以上等级即可使用。</p>' +
        '<div class="acts">' +
          (needLogin
            ? '<a class="btn btn-main" href="login.html?next=' + encodeURIComponent(location.pathname + location.search) + '">登录 / 注册</a>'
            : '<a class="btn btn-main" href="membership.html">查看会员权益</a>') +
          '<a class="btn btn-ghost" href="courses.html">先逛逛课程</a>' +
        '</div>' +
      '</div>';
  }

  function restoreChat() {
    var quick = document.querySelector('.xq-quick');
    var input = document.querySelector('.xq-input');
    if (quick) quick.style.display = '';
    if (input) input.style.display = '';
    var body = document.getElementById('xq-body');
    if (body && !body.querySelector('.xq-msg')) welcome();
  }

  // ---------- 初始化 ----------
  function init() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    els = build();
    welcome();

    els.launcher.addEventListener('click', async () => {
      els.panel.classList.add('open');
      els.launcher.classList.add('hidden');

      // 会员门禁：先探测权限，非会员显示付费墙
      if (accessState === null) {
        var body = document.getElementById('xq-body');
        if (body) body.innerHTML = '<div class="xq-lock"><div class="ic">⏳</div><p>正在检查访问权限…</p></div>';
        await checkAccess();
      }
      if (accessState === 'granted') {
        restoreChat();
      } else {
        renderLock();
        return;
      }
      const ta = document.getElementById('xq-ta');
      if (ta) ta.focus();
    });

    els.panel.addEventListener('click', function (e) {
      const act = e.target.getAttribute('data-act');
      if (act === 'close') {
        els.panel.classList.remove('open');
        els.launcher.classList.remove('hidden');
      } else if (act === 'reset') {
        setSessionId(null);
        welcome();
      } else if (act === 'lead-cancel') {
        closeLead();
      }
      const q = e.target.getAttribute('data-q');
      if (q) send(q);
    });

    els.lead.addEventListener('click', function (e) {
      const act = e.target.getAttribute('data-act');
      if (act === 'lead-cancel') closeLead();
      if (e.target === els.lead) closeLead();
    });
    document.getElementById('xq-lead-submit').addEventListener('click', submitLead);

    const ta = document.getElementById('xq-ta');
    ta.addEventListener('input', function () {
      ta.style.height = 'auto';
      ta.style.height = Math.min(100, ta.scrollHeight) + 'px';
    });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send(ta.value);
      }
    });
    document.getElementById('xq-send').addEventListener('click', () => send(ta.value));

    // 全站暴露手动打开入口（供商业化页等使用）
    window.XiaoQ = {
      open: function () {
        els.panel.classList.add('open');
        els.launcher.classList.add('hidden');
        setTimeout(() => { const t = document.getElementById('xq-ta'); if (t) t.focus(); }, 50);
      },
      close: function () {
        els.panel.classList.remove('open');
        els.launcher.classList.remove('hidden');
      },
      ask: send,
      lead: openLead,
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
