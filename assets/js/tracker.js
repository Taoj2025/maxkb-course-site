/**
 * 前端访问记录采集器
 *
 * 用法：在需要采集的页面引入本脚本，然后调用：
 *   window.Tracker.page('market')                 页面浏览
 *   window.Tracker.content(courseId, lessonId, type)  打开课时内容
 *   window.Tracker.heartbeat('doc_read', 30)      阅读/观看心跳（秒）
 *   window.Tracker.event('link_click', {...})     一次性事件
 *   window.Tracker.download(name, url)             附件下载
 *
 * 设计要点：
 *   · **批量上报**：事件先进队列，攒够 8 条或每 10 秒发一次
 *     → 避免每个事件一个请求把后端打爆
 *   · **心跳节流**：同类心跳最短间隔 5 秒，避免刷数据
 *   · **游客也能记**：未登录同样上报（user_id 为空）
 *   · **不阻塞页面**：sendBeacon 优先，失败降级 fetch
 *   · **页面隐藏时立即冲刷**：beforeunload / visibilitychange
 */
(function () {
  'use strict';

  var API = '/api/track';
  var BATCH_MAX = 8;
  var FLUSH_INTERVAL = 10000;
  var HEARTBEAT_MIN_GAP = 5000;   // 同类心跳最短间隔（ms）

  var queue = [];
  var timer = null;
  var lastHeartbeat = {};   // { type: timestamp }
  var sent = 0;

  function token() {
    try { return (window.MAXKB_API_TOKEN && window.MAXKB_API_TOKEN.get()) || ''; } catch (e) { return ''; }
  }

  function deviceType() {
    var ua = navigator.userAgent || '';
    if (/iPad|Tablet|PlayBook|Silk/i.test(ua)) return 'tablet';
    if (/Mobile|Android|iPhone|iPod|Windows Phone/i.test(ua)) return 'mobile';
    return 'desktop';
  }

  function context() {
    return {
      page: location.pathname.replace(/^\//, '').replace(/\.html$/, '') || 'index',
      referrer: document.referrer || null,
      device: deviceType(),
    };
  }

  function push(ev) {
    queue.push(ev);
    if (queue.length >= BATCH_MAX) flush();
    else schedule();
  }

  function schedule() {
    if (timer) return;
    timer = setTimeout(flush, FLUSH_INTERVAL);
  }

  function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!queue.length) return;

    var events = queue.splice(0, 50);
    var body = JSON.stringify({ events: events, context: context() });
    var t = token();
    var headers = { 'Content-Type': 'application/json' };
    if (t) headers.Authorization = 'Bearer ' + t;

    // 优先 sendBeacon（页面卸载时不丢）
    try {
      if (navigator.sendBeacon && Blob) {
        var blob = new Blob([body], { type: 'application/json' });
        if (navigator.sendBeacon(API, blob)) { sent += events.length; return; }
      }
    } catch (e) { /* 降级到 fetch */ }

    try {
      fetch(API, {
        method: 'POST',
        headers: headers,
        body: body,
        keepalive: true,
      }).then(function () { sent += events.length; }).catch(function () {
        // 失败则丢弃（不重试，避免离线时堆积）
      });
    } catch (e) { /* ignore */ }
  }

  // ── 事件构造 ──
  function base(type) { return { type: type, ts: Date.now() }; }

  function page(name) {
    var ev = base('page_view');
    ev.meta = { page: name || context().page };
    push(ev);
  }

  function content(courseId, lessonId, contentType) {
    var ev = base('content_view');
    ev.courseId = courseId || null;
    ev.lessonId = lessonId || null;
    ev.contentType = contentType || null;
    push(ev);
  }

  function heartbeat(type, seconds, extra) {
    var now = Date.now();
    var key = type + (extra && extra.lessonId ? ':' + extra.lessonId : '');
    if (lastHeartbeat[key] && now - lastHeartbeat[key] < HEARTBEAT_MIN_GAP) return;
    lastHeartbeat[key] = now;

    var ev = base(type || 'doc_read');
    if (extra) {
      if (extra.courseId) ev.courseId = extra.courseId;
      if (extra.lessonId) ev.lessonId = extra.lessonId;
      if (extra.contentType) ev.contentType = extra.contentType;
    }
    ev.duration = Math.max(0, Math.round(seconds || 0));
    if (extra && extra.position !== undefined) {
      ev.meta = { position: String(extra.position).slice(0, 200) };
    }
    push(ev);
  }

  function event(type, meta, ids) {
    var ev = base(type);
    if (ids) {
      if (ids.courseId) ev.courseId = ids.courseId;
      if (ids.lessonId) ev.lessonId = ids.lessonId;
      if (ids.contentType) ev.contentType = ids.contentType;
    }
    if (meta) ev.meta = meta;
    push(ev);
  }

  function download(name, url, ids) {
    var ev = base('download');
    ev.meta = { name: String(name || '').slice(0, 200), url: String(url || '').slice(0, 500) };
    if (ids) {
      if (ids.courseId) ev.courseId = ids.courseId;
      if (ids.lessonId) ev.lessonId = ids.lessonId;
    }
    push(ev);
  }

  // ── 页面离开时冲刷 ──
  window.addEventListener('beforeunload', flush);
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flush();
  });

  window.Tracker = {
    page: page,
    content: content,
    heartbeat: heartbeat,
    event: event,
    download: download,
    flush: flush,
    getSentCount: function () { return sent; },
    getQueueSize: function () { return queue.length; },
  };
})();
