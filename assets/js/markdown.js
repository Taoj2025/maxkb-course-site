/**
 * 全站共享的 Markdown 渲染器
 *
 * 用法： window.MaxKBMarkdown.render(mdText) → HTML 字符串
 *
 * ⚠️ 2027-01-01 新建：这份渲染器此前被复制了三份 ——
 *    assets/js/chat-widget.js（19 个页面在用）、admin-content.html、learn.html。
 *    三份已经分叉：
 *      · 占位符哨兵一处用 0x00、一处用 0x01
 *      · chat-widget 那份只支持代码块/行内码/标题/列表，
 *        不支持图片和表格 → AI 回复里放不出图和表，
 *        而后台预览与学习页都支持（同一份内容三种渲染结果）
 *    现在收成一份，三处共用。
 *
 * 占位符说明：代码块先摘出来存进 blocks 数组，正文里留一个占位符，
 *    最后再替换回去。占位符用 NUL（\u0000）做分隔符 —— 它不可能出现在正文里，
 *    所以不会误伤用户内容。
 *
 * ⚠️ 源码里写的是转义序列 '\u0000'，不是裸控制字节：
 *    裸 NUL 会让 grep / file 把整个文件当成二进制直接跳过 ——
 *    全仓范围的搜索、审计、批量替换会静默漏掉这个文件；
 *    git 的二进制探测（看前 8000 字节）也可能误判，diff 就变成
 *    "Binary files differ"，无法 review。
 *    运行时语义完全一致：'\u0000' === '\x00'。
 */
(function (global) {
  'use strict';

  // 代码块占位符（NUL 分隔，运行时等价于裸 \x00）
  // ⚠️ 开标记与闭标记必须分开定义 —— 之前写成一个 '…BLOCK' 常量，
  //    拼出来是 «NUL BLOCK0 NUL BLOCK»，还原正则只吃掉前半段，
  //    正文里会残留一个 "BLOCK" 字样。
  var SENTINEL_OPEN = '\u0000BLOCK';
  var SENTINEL_CLOSE = '\u0000';

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * 把 Markdown 渲染成 HTML。
   *
   * 支持：# 标题 · **粗体** · *斜体* · `行内码` · ```代码块``` ·
   *       引用 > · 无序/有序列表 · 分隔线 --- ·
   *       表格 | a | b | · 图片 ![alt](url) · 链接 [text](url)
   */
  function render(src) {
    if (!src) return '';

    var s = escapeHtml(src);
    var blocks = [];

    // 1) 代码块 —— 先摘出来，避免里面的内容被后续规则改写
    s = s.replace(/```(\w*)\n([\s\S]*?)```/g, function (m, lang, code) {
      blocks.push('<pre><code>' + code.replace(/^\n/, '').replace(/\n$/, '') + '</code></pre>');
      return SENTINEL_OPEN + (blocks.length - 1) + SENTINEL_CLOSE;
    });

    // 2) 行内代码
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');

    // 3) 图片 —— 课程内容「图文并茂」的关键
    //    图片渲染失败时给一块占位提示，不留一个碎掉的图标
    // ⚠️ onerror 属性里只能用 &quot; 表示双引号 ——
    //    写成 class="md-figure-fail" 会把外层双引号属性提前截断，
    //    属性值残缺、alt 文本漏进正文，而且图片明明 200 也照样显示「加载失败」。
    //    &quot; 在 HTML 属性值里会被解码成 "，但不参与属性边界判定 —— 正是这里需要的。
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, function (m, alt, url) {
      return '<figure class="md-figure"><img src="' + url + '" alt="' + alt +
        '" loading="lazy" onerror="this.outerHTML=\'<div class=&quot;md-figure-fail&quot;>🖼️ 图片加载失败：' +
        alt + '</div>\'">' +
        (alt ? '<figcaption>' + alt + '</figcaption>' : '') + '</figure>';
    });

    // 4) 链接
    s = s.replace(/\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, text, url) {
      return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + text + '</a>';
    });

    // 5) 表格 —— 表头 + 分隔行 + 数据行
    s = s.replace(/^\|([^\n]+)\|\n\|([-:\s|]+)\|\n((?:\|[^\n]*\|\n?)+)/gm, function (m, head, sep, body) {
      var ths = head.split('|').filter(Boolean)
        .map(function (x) { return '<th>' + x.trim() + '</th>'; }).join('');
      var tds = body.trim().split('\n').map(function (row) {
        return '<tr>' + row.split('|').filter(Boolean)
          .map(function (x) { return '<td>' + x.trim() + '</td>'; }).join('') + '</tr>';
      }).join('');
      // class="table" —— 全站表格基线样式（style.css 的 .table）
      return '<table class="table"><thead><tr>' + ths + '</tr></thead><tbody>' + tds + '</tbody></table>';
    });

    // 6) 逐行处理：标题 / 引用 / 列表 / 分隔线 / 段落
    var lines = s.split('\n'), out = [], inUl = false, inOl = false;

    function closeLists() {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
    }

    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      var hm = ln.match(/^(#{1,4})\s+(.*)$/);
      var ul = ln.match(/^\s*[-*]\s+(.*)$/);
      var ol = ln.match(/^\s*\d+\.\s+(.*)$/);
      // ⚠️ escapeHtml 已经把 '>' 转成 '&gt;'，这里必须匹配 '&gt;' ——
      //    原来三份副本都写成 /^>/\s?(.*)$/，引用块从来没生效过。
      var bq = ln.match(/^&gt;\s?(.*)$/);
      var hr = ln.match(/^\s*([-*_])\1{2,}\s*$/);

      if (hm) {
        closeLists();
        var lv = Math.min(hm[1].length, 4);
        out.push('<h' + lv + '>' + hm[2] + '</h' + lv + '>');
      } else if (hr) {
        closeLists();
        out.push('<hr>');
      } else if (bq) {
        closeLists();
        out.push('<blockquote>' + bq[1] + '</blockquote>');
      } else if (ul) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (!inUl) { out.push('<ul>'); inUl = true; }
        out.push('<li>' + ul[1] + '</li>');
      } else if (ol) {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (!inOl) { out.push('<ol>'); inOl = true; }
        out.push('<li>' + ol[1] + '</li>');
      } else if (!ln.trim()) {
        closeLists();
      } else if (/^\u0000BLOCK\d+\u0000$/.test(ln)) {
        // 代码块占位符 —— 不能裹 <p>（还原后会是 <p><pre>…</pre></p>）
        closeLists();
        out.push(ln);
      } else if (/^<(table|figure|pre|blockquote|hr)\b/i.test(ln)) {
        // 块级元素不能裹在 <p> 里 —— <p><table>…</table></p> 是非法 HTML，
        // 浏览器会自动拆开 <p>，导致表格前后多出空段落。
        closeLists();
        out.push(ln);
      } else {
        closeLists();
        out.push('<p>' + ln + '</p>');
      }
    }
    closeLists();

    // 7) 把代码块塞回原位
    var html = out.join('\n').replace(
      /\u0000BLOCK(\d+)\u0000/g,
      function (m, idx) { return blocks[+idx]; });

    // 8) 行内强调（放在最后，免得把已生成的标签内容改掉）
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');

    return html;
  }

  global.MaxKBMarkdown = {
    render: render,
    escapeHtml: escapeHtml,
  };
})(typeof window !== 'undefined' ? window : this);
