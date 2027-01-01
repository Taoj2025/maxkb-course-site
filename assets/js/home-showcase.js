/**
 * 首页动态展示区
 *
 * 需求（2027-01-01）：「用户可以在首页就看到这些内容，动态循环展示」
 *
 * 特点：
 *   · 数据来自真实接口（/api/market/courses + /api/media/course/:slug），
 *     不是写死的假数据 —— 后台改了课程内容，首页自动跟着变
 *   · 自动轮播：每 4.5 秒切一张，手动悬停暂停
 *   · 支持左右箭头 + 圆点指示器 + 键盘方向键
 *   · 懒加载图片 + 失败兜底
 *   · 无障碍：aria-live 播报 + 尊重 prefers-reduced-motion
 */

(function () {
  'use strict';

  var apiBase = (window.MAXKB_CONFIG || {}).API_BASE || '';

  var state = {
    slides: [],
    index: 0,
    timer: null,
    userPaused: false,   // 用户用播放/暂停按钮手动停的
    paused: false,
    INTERVAL: 4500,
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtNum(n) {
    n = Number(n) || 0;
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + ' 万';
    return String(n);
  }

  /**
   * 从真实接口拉取课程与媒体，组装成展示卡片
   */
  function buildSlides(courses) {
    var slides = [];

    courses.forEach(function (c) {
      var slide = {
        slug: c.slug,
        title: c.title,
        subtitle: c.subtitle || '',
        icon: c.icon || '📘',
        price: c.price,
        minPlan: c.min_plan,
        lessons: c.lessons_count,
        sales: c.sales,
        rating: c.rating,
        cover: c.cover_url || '',
        intro: (c.description || c.subtitle || '').slice(0, 110),
        video: null,
        tags: (c.tags || []).slice(0, 3),
      };
      slides.push(slide);
    });

    // 并发拉媒体，补上介绍视频与图集
    return Promise.all(slides.map(function (s) {
      return fetch(apiBase + '/api/media/course/' + encodeURIComponent(s.slug))
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (d && d.ok) {
            if (d.introVideo && d.introVideo.embedUrl) {
              s.video = {
                embedUrl: d.introVideo.embedUrl,
                title: d.introVideo.title,
                caption: d.introVideo.caption,
              };
            }
            // 有图优先用图作封面
            var g = (d.gallery || []).filter(function (x) { return x.imageUrl; })[0];
            if (g && !s.cover) s.cover = g.imageUrl;
            s.gallery = (d.gallery || []).filter(function (x) { return x.imageUrl; }).slice(0, 4);
          }
          return s;
        })
        .catch(function () { return s; });
    }));
  }

  function slideHtml(s, i) {
    var cover = s.cover
      ? '<img src="' + esc(s.cover) + '" alt="' + esc(s.title) + '" loading="lazy" ' +
        'onerror="this.style.display=\'none\'"' + '>'
      : '';
    var videoTag = s.video
      ? '<div class="hs-video-flag">🎬 有介绍视频</div>'
      : '';
    var priceTag = s.price > 0
      ? '<span class="hs-price">¥' + esc(s.price) + '</span>'
      : '<span class="hs-price free">免费</span>';

    return '<div class="hs-slide' + (i === 0 ? ' active' : '') + '" data-i="' + i + '" role="group" ' +
      'aria-roledescription="幻灯片" aria-label="' + (i + 1) + ' / ' + state.slides.length + '：' + esc(s.title) + '">' +
      '<div class="hs-media">' + cover +
        '<div class="hs-media-ov"></div>' +
        '<div class="hs-badges">' + videoTag + '</div>' +
        '<div class="hs-icon">' + esc(s.icon) + '</div>' +
      '</div>' +
      '<div class="hs-info">' +
        '<div class="hs-top"><span class="hs-cat">' + esc(s.minPlan === 'free' ? '免费课程' : (s.minPlan === 'flagship' ? '旗舰课程' : '标准课程')) + '</span>' + priceTag + '</div>' +
        '<h3>' + esc(s.title) + '</h3>' +
        (s.subtitle ? '<p class="hs-sub">' + esc(s.subtitle) + '</p>' : '') +
        (s.intro ? '<p class="hs-desc">' + esc(s.intro) + '…</p>' : '') +
        '<div class="hs-meta">' +
          '<span>📚 ' + esc(s.lessons || 0) + ' 课时</span>' +
          '<span>🔥 已售 ' + fmtNum(s.sales) + '</span>' +
          '<span>★ ' + Number(s.rating || 5).toFixed(1) + '</span>' +
        '</div>' +
        (s.tags && s.tags.length
          ? '<div class="hs-tags">' + s.tags.map(function (t) {
              return '<span>' + esc(t) + '</span>';
            }).join('') + '</div>'
          : '') +
        '<div class="hs-actions">' +
          '<a class="hs-btn primary" href="market.html?course=' + encodeURIComponent(s.slug) + '">查看课程</a>' +
          '<a class="hs-btn" href="learn.html?course=' + encodeURIComponent(s.slug) + '">进入学习 →</a>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function render() {
    var box = document.getElementById('hs-track');
    if (!box) return;
    if (!state.slides.length) {
      box.innerHTML = '<div class="hs-empty"><div class="ic">⏳</div><b>正在加载课程…</b></div>';
      return;
    }
    box.innerHTML = state.slides.map(slideHtml).join('');

    // 圆点
    var dots = document.getElementById('hs-dots');
    if (dots) {
      dots.innerHTML = state.slides.map(function (s, i) {
        return '<button class="hs-dot' + (i === 0 ? ' active' : '') + '" data-goto="' + i + '" ' +
          'aria-label="第 ' + (i + 1) + ' 张：' + esc(s.title) + '"></button>';
      }).join('');
      dots.querySelectorAll('[data-goto]').forEach(function (b) {
        b.addEventListener('click', function () {
          go(parseInt(b.getAttribute('data-goto'), 10));
          restart();
        });
      });
    }

    // 滑动切换
    box.querySelectorAll('.hs-slide').forEach(function (el) {
      el.addEventListener('click', function (e) {
        if (e.target.closest('a')) return;
        go(parseInt(el.getAttribute('data-i'), 10));
      });
    });

    var prev = document.getElementById('hs-prev');
    var next = document.getElementById('hs-next');
    if (prev) prev.addEventListener('click', function () { go(state.index - 1); restart(); });
    if (next) next.addEventListener('click', function () { go(state.index + 1); restart(); });

    go(0);
    start();
  }

  function go(i) {
    if (!state.slides.length) return;
    var n = state.slides.length;
    state.index = ((i % n) + n) % n;

    var slides = document.querySelectorAll('#hs-track .hs-slide');
    for (var k = 0; k < slides.length; k++) {
      slides[k].classList.toggle('active', k === state.index);
      slides[k].setAttribute('aria-hidden', k === state.index ? 'false' : 'true');
    }
    var dots = document.querySelectorAll('#hs-dots .hs-dot');
    for (var j = 0; j < dots.length; j++) {
      dots[j].classList.toggle('active', j === state.index);
    }
    var live = document.getElementById('hs-live');
    if (live) live.textContent = '第 ' + (state.index + 1) + ' / ' + n + ' 张：' + state.slides[state.index].title;
    syncProgress();
  }

  /**
   * 自动播放进度条
   *
   * 轮播一直在循环，但「正在循环」这件事本身是看不见的 ——
   * 4.5s 换一张、动画 0.55s，观感上很容易被当成静止内容。
   * 这条进度条每转一张重新走一遍，把循环变成可见的事实。
   * 鼠标悬停暂停时条子也跟着停，用户就知道是「暂停」不是「坏了」。
   */
  function progressEl() { return document.querySelector('.hs-progress'); }

  function syncProgress() {
    var p = progressEl();
    if (!p) return;
    var i = p.querySelector('i');
    if (!i) return;
    var paused = state.paused || state.userPaused;
    p.classList.toggle('paused', paused);
    // 切页时让动画从头再走一遍（去掉动画再触发，确保重新开始）
    i.style.animation = 'none';
    void i.offsetWidth;
    i.style.animation = '';
  }

  function start() {
    stop();
    // 尊重「减少动效」偏好
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    state.timer = setInterval(function () {
      if (!state.paused && !state.userPaused) go(state.index + 1);
    }, state.INTERVAL);
  }
  function stop() { if (state.timer) { clearInterval(state.timer); state.timer = null; } }
  function restart() { start(); syncProgress(); }

  function bindEvents() {
    var root = document.getElementById('hs-showcase');
    if (!root) return;
    root.addEventListener('mouseenter', function () { state.paused = true; syncProgress(); });
    root.addEventListener('mouseleave', function () { state.paused = false; syncProgress(); });

    // 播放 / 暂停开关
    var toggle = document.getElementById('hs-toggle');
    if (toggle) {
      toggle.addEventListener('click', function (e) {
        e.stopPropagation();
        state.userPaused = !state.userPaused;
        toggle.setAttribute('aria-pressed', state.userPaused ? 'true' : 'false');
        toggle.setAttribute('aria-label', state.userPaused ? '继续自动播放' : '暂停自动播放');
        toggle.textContent = state.userPaused ? '\u25B6' : '\u23F8';
        syncProgress();
      });
    }

    document.addEventListener('keydown', function (e) {
      var root = document.getElementById('hs-showcase');
      if (!root) return;
      var r = root.getBoundingClientRect();
      var visible = r.top < window.innerHeight && r.bottom > 0;
      if (!visible) return;
      if (e.key === 'ArrowLeft') { go(state.index - 1); restart(); }
      if (e.key === 'ArrowRight') { go(state.index + 1); restart(); }
    });

    // 标签页切到后台时暂停，回到前台继续
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') stop();
      else start();
    });
  }

  async function init() {
    var root = document.getElementById('hs-showcase');
    if (!root) return;

    try {
      var res = await fetch(apiBase + '/api/market/courses?sort=popular');
      var d = await res.json();
      if (!d.ok || !d.items || !d.items.length) {
        document.getElementById('hs-track').innerHTML =
          '<div class="hs-empty">' +
            '<div class="ic">🗂</div>' +
            '<b>课程市场还没有上架课程</b>' +
            '<span>在后台「课程管理」里发布课程后，这里会立刻同步显示。</span>' +
            '<a href="market.html">打开课程市场 →</a>' +
          '</div>';
        return;
      }
      state.slides = await buildSlides(d.items);
      render();
      bindEvents();
    } catch (e) {
      var t = document.getElementById('hs-track');
      if (t) {
        t.innerHTML =
          '<div class="hs-empty">' +
            '<div class="ic">📚</div>' +
            '<b>课程列表暂时加载不出来</b>' +
            '<span>接口暂时没有响应，或者网络被拦了一下。课程市场本身是好的，' +
              '可以直接过去挑。</span>' +
            '<a href="market.html">前往课程市场 →</a>' +
          '</div>';
      }
    }
  }

  window.MAXKB_HOMESHOWCASE = { go: go, restart: restart, stop: stop };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
