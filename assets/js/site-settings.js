/**
 * 站点设置前端读取与渲染
 *
 * 目的：把硬编码在 23 个页面的联系方式/站点信息/SEO 改成从接口读取，
 *       管理员改一次，全站即时生效（无需改代码、无需重新部署）。
 *
 * 用法（页面里）：
 *   <span data-site="contact_wechat"></span>        → 自动填入微信号
 *   <a data-site-link="contact_wechat">微信</a>     → 自动填 href（wechat 类做链接映射）
 *   <meta name="description" data-site="site_description">  → 自动填 content
 *
 * 加载策略：**不阻塞页面渲染**（先显示原硬编码内容，接口回来后再覆盖）
 *   → 即使接口挂了，页面照常显示，只是没更新成最新配置。
 */
(function () {
  'use strict';

  var cache = null;
  var pending = null;

  /** 把 key 映射成可点击的链接 */
  function toLink(key, value) {
    if (!value) return '';
    if (key === 'contact_wechat') {
      // 微信无法直接深链，展示为纯文本更安全
      return '';
    }
    if (/^(https?:\/\/|mailto:)/i.test(value)) return value;
    return '';
  }

  function renderOne(el, key, value) {
    if (el.tagName === 'META') {
      el.setAttribute('content', value);
    } else if (el.hasAttribute('data-site-link')) {
      var href = toLink(key, value);
      if (href) { el.setAttribute('href', href); el.setAttribute('rel', 'noopener'); }
      else { el.removeAttribute('href'); }
      el.textContent = value;
    } else {
      el.textContent = value;
    }
  }

  function applyAll(settings) {
    var nodes = document.querySelectorAll('[data-site]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var key = el.getAttribute('data-site');
      if (settings[key] !== undefined && settings[key] !== '') {
        renderOne(el, key, settings[key]);
      }
    }

    // 功能开关：控制元素显隐
    var flags = window.MAXKB_SITE_FLAGS || {};
    Object.keys(flags).forEach(function (flag) {
      var attr = 'data-feature="' + flag + '"';
      var targets = document.querySelectorAll('[' + attr + ']');
      for (var j = 0; j < targets.length; j++) {
        targets[j].style.display = flags[flag] ? '' : 'none';
      }
    });
  }

  function load() {
    if (cache) { applyAll(cache); return Promise.resolve(cache); }
    if (pending) return pending;

    pending = fetch('/api/site/settings', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.ok) {
          cache = d.settings || {};
          window.MAXKB_SITE_FLAGS = d.flags || {};
          window.MAXKB_SITE_SETTINGS = cache;
          applyAll(cache);
          document.dispatchEvent(new CustomEvent('maxkb:site:settings', { detail: cache }));
          return cache;
        }
        return {};
      })
      .catch(function () {
        // 接口不可达 → 保持原硬编码内容，不报错不阻塞
        return {};
      });

    return pending;
  }

  window.MAXKB_SITE = {
    load: load,
    get: function (key) { return cache ? cache[key] : ''; },
    flags: function () { return window.MAXKB_SITE_FLAGS || {}; },
    isEnabled: function (key) { return !!(window.MAXKB_SITE_FLAGS || {})[key]; },
  };

  // DOM 就绪后立即加载（不阻塞首屏）
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', load);
  } else {
    load();
  }
})();
