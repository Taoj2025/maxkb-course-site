/**
 * MaxKB 管理后台 · v2 (2026-09-11)
 * 改动：完全去掉 localStorage 假数据，调用 /api/admin/* 真实数据
 */

(function () {
  let currentPage = 1;
  let currentPageSize = 20;
  let currentQuery = '';

  // ============ 管理员登录 ============
  function showLogin() {
    document.getElementById('login-panel').style.display = 'flex';
    document.getElementById('admin-panel').style.display = 'none';
  }

  function showAdmin() {
    document.getElementById('login-panel').style.display = 'none';
    document.getElementById('admin-panel').style.display = 'block';
  }

  async function doLogin() {
    const email = document.getElementById('admin-email').value.trim();
    const password = document.getElementById('admin-password').value;
    const errorEl = document.getElementById('admin-error');
    errorEl.textContent = '';

    if (!email || !password) {
      errorEl.textContent = '请输入邮箱和密码';
      return;
    }

    try {
      const r = await window.api.login(email, password);
      if (r.user.role !== 'admin') {
        errorEl.textContent = '⚠️ 该账号不是管理员（role=' + r.user.role + '）';
        window.api.logout();
        return;
      }
      // ⚠️ 关键（2027-01-01 修复）：api.js 的 login() **只返回 token，不写入 localStorage**
      //    这里必须显式写入 —— 否则刷新页面后登录态丢失，
      //    表现为「登录成功 → 刷新又要求登录」。
      try { window.MAXKB_API_TOKEN.set(r.token); } catch (e) {}
      try { window.MAXKB_API_USER.set(r.user); } catch (e) {}
      showAdmin();
      await Promise.all([loadStats(), loadUsers(), loadLogs(), loadChatStats(), loadLeads()]);
    } catch (e) {
      errorEl.textContent = '登录失败：' + (e.message || e);
    }
  }

  // ============ 数据看板 ============
  async function loadStats() {
    try {
      const s = await window.api.adminStats();
      document.getElementById('stat-total').textContent     = s.total_users || 0;
      document.getElementById('stat-standard').textContent  = (s.plan_distribution && s.plan_distribution.standard) || 0;
      document.getElementById('stat-flagship').textContent  = (s.plan_distribution && s.plan_distribution.flagship) || 0;
      document.getElementById('stat-free').textContent      = (s.plan_distribution && s.plan_distribution.free) || 0;
      document.getElementById('stat-downloads').textContent = s.total_downloads || 0;
      document.getElementById('stat-revenue').textContent   = '¥' + (s.estimated_revenue_yuan || 0);
      document.getElementById('stat-messages').textContent  = s.new_messages || 0;
      document.getElementById('stat-articles').textContent  = s.published_articles || 0;
    } catch (e) {
      console.error('loadStats failed:', e);
    }
  }

  // ============ 用户列表 ============
  async function loadUsers(page = 1) {
    currentPage = page;
    try {
      const r = await window.api.adminUsers({ page, size: currentPageSize, q: currentQuery });
      renderUserTable(r.items);
      renderPagination(r.total, page);
    } catch (e) {
      console.error('loadUsers failed:', e);
      if (e.status === 401 || e.status === 403) {
        showLogin();
      }
    }
  }

  function renderUserTable(items) {
    const tbody = document.getElementById('user-tbody');
    if (!tbody) return;

    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 24px; color: var(--gray);">暂无用户</td></tr>';
      return;
    }

    const planColor = { 'free': '#94A3B8', 'standard': '#8B5CF6', 'flagship': '#5B2EBF' };
    const statusColor = { 'active': '#34D399', 'expired': '#F59E0B', 'banned': '#EF4444' };

    tbody.innerHTML = items.map(u => `
      <tr>
        <td><strong>${escapeHtml(u.email)}</strong>${u.role === 'admin' ? ' 👑' : ''}</td>
        <td><span class="plan-badge" style="background:${planColor[u.plan_id]};">${planName(u.plan_id)}</span></td>
        <td><span class="status-badge" style="background:${statusColor[u.status]};">${u.status}</span></td>
        <td>${formatDate(u.joined_at)}</td>
        <td>${u.upgraded_at ? formatDate(u.upgraded_at) : '—'}</td>
        <td>${u.expires_at ? formatDate(u.expires_at) : '—'}</td>
        <td>${u.total_downloads || 0}</td>
        <td class="actions">
          <button onclick="window.MAXKB_ADMIN.upgrade('${u.id}', 'standard')" class="btn-mini btn-standard">升标准</button>
          <button onclick="window.MAXKB_ADMIN.upgrade('${u.id}', 'flagship')" class="btn-mini btn-flagship">升旗舰</button>
          <button onclick="window.MAXKB_ADMIN.downgrade('${u.id}')" class="btn-mini">降免费</button>
          ${u.status === 'banned'
            ? `<button onclick="window.MAXKB_ADMIN.unban('${u.id}')" class="btn-mini btn-success">解封</button>`
            : `<button onclick="window.MAXKB_ADMIN.ban('${u.id}')" class="btn-mini btn-danger">封禁</button>`
          }
        </td>
      </tr>
    `).join('');
  }

  function renderPagination(total, page) {
    const totalPages = Math.max(1, Math.ceil(total / currentPageSize));
    const pg = document.getElementById('pagination');
    if (!pg) return;
    pg.innerHTML = `
      <span style="color:var(--gray);">共 ${total} 条 / 第 ${page} / ${totalPages} 页</span>
      <button onclick="window.MAXKB_ADMIN.loadUsers(${page - 1})" ${page <= 1 ? 'disabled' : ''} class="btn-mini">上一页</button>
      <button onclick="window.MAXKB_ADMIN.loadUsers(${page + 1})" ${page >= totalPages ? 'disabled' : ''} class="btn-mini">下一页</button>
    `;
  }

  // ============ 操作 ============
  async function upgrade(id, plan) {
    const user = currentUserList.find(u => u.id === id);
    if (!user) return alert('用户不存在');
    if (!confirm(`确认将 ${user.email} 升级到 ${planName(plan)}？`)) return;
    try {
      await window.api.adminUpgrade(id, plan);
      alert('✅ 已升级');
      await Promise.all([loadStats(), loadUsers(currentPage)]);
    } catch (e) {
      alert('升级失败：' + e.message);
    }
  }

  async function downgrade(id) {
    const user = currentUserList.find(u => u.id === id);
    if (!user) return alert('用户不存在');
    if (!confirm(`确认将 ${user.email} 降级到免费会员？`)) return;
    try {
      await window.api.adminDowngrade(id);
      alert('✅ 已降级');
      await Promise.all([loadStats(), loadUsers(currentPage)]);
    } catch (e) {
      alert('降级失败：' + e.message);
    }
  }

  async function ban(id) {
    const user = currentUserList.find(u => u.id === id);
    if (!user) return alert('用户不存在');
    if (!confirm(`确认封禁 ${user.email}？封禁后无法登录。`)) return;
    try {
      await window.api.adminBan(id);
      alert('✅ 已封禁');
      await loadUsers(currentPage);
    } catch (e) {
      alert('封禁失败：' + e.message);
    }
  }

  async function unban(id) {
    try {
      await window.api.adminUnban(id);
      alert('✅ 已解封');
      await loadUsers(currentPage);
    } catch (e) {
      alert('解封失败：' + e.message);
    }
  }

  async function doSearch() {
    currentQuery = document.getElementById('search-input').value.trim();
    await loadUsers(1);
  }

  async function exportCSV() {
    try {
      const r = await window.api.adminUsers({ size: 1000, q: currentQuery });
      const rows = [['邮箱', '套餐', '状态', '注册时间', '升级时间', '到期时间', '下载数', '角色']];
      r.items.forEach(u => rows.push([
        u.email, u.plan_id, u.status, u.joined_at, u.upgraded_at || '', u.expires_at || '',
        u.total_downloads || 0, u.role || 'user'
      ]));
      const csv = '﻿' + rows.map(row => row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'maxkb_users_' + new Date().toISOString().slice(0, 10) + '.csv';
      a.click(); URL.revokeObjectURL(url);
    } catch (e) {
      alert('导出失败：' + e.message);
    }
  }

  async function loadLogs() {
    try {
      const r = await window.api.adminLogs(20);
      const tbody = document.getElementById('logs-tbody');
      if (!tbody) return;
      tbody.innerHTML = r.items.map(l => `
        <tr>
          <td>${formatDate(l.created_at)}</td>
          <td>${escapeHtml(l.admin_email)}</td>
          <td><code>${escapeHtml(l.action)}</code></td>
          <td>${l.target_id || '—'}</td>
          <td><code style="font-size:11px;">${escapeHtml(JSON.stringify(l.details || {}))}</code></td>
        </tr>
      `).join('') || '<tr><td colspan="5" style="text-align:center; padding: 16px; color: var(--gray);">暂无操作日志</td></tr>';
    } catch (e) {
      console.error('loadLogs failed:', e);
    }
  }

  async function refreshAll() {
    await Promise.all([loadStats(), loadUsers(currentPage), loadLogs(), loadChatStats(), loadLeads(), loadCourses()]);
  }

  // ============ 智能体 · 留资看板 ============

  // 智能体运行指标
  async function loadChatStats() {
    try {
      const s = await window.api.adminChatStats();
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('cs-sessions', s.total_sessions || 0);
      set('cs-messages', s.user_messages || 0);
      set('cs-fallback', s.fallback_messages || 0);
      set('cs-fallback-rate', (s.fallback_rate || 0) + '%');
      set('cs-memories', s.long_term_memories || 0);
      set('cs-leads-new', (s.leads_by_status && s.leads_by_status.new) || 0);
      // 兜底激活率 > 0 时标红提醒 —— 「发布成功」不等于「内容达标」
      const fbEl = document.getElementById('cs-fallback');
      if (fbEl) {
        fbEl.style.color = (s.fallback_messages || 0) > 0 ? '#EF4444' : '#10B981';
      }
    } catch (e) {
      console.error('loadChatStats failed:', e);
    }
  }

  // 留资列表
  async function loadLeads() {
    const tbody = document.getElementById('leads-tbody');
    if (!tbody) return;
    try {
      const status = (document.getElementById('lead-status-filter') || {}).value || 'all';
      const source = (document.getElementById('lead-source-filter') || {}).value || 'all';
      const r = await window.api.adminLeads({ status, source, limit: 100 });
      renderLeads(r.items || []);
    } catch (e) {
      console.error('loadLeads failed:', e);
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 24px; color: #EF4444;">加载失败：' + escapeHtml(e.message) + '</td></tr>';
    }
  }

  const LEAD_STATUS = {
    'new':      { label: '新留资', color: '#EF4444' },
    'contacted':{ label: '已联系', color: '#F59E0B' },
    'converted':{ label: '已成交', color: '#10B981' },
    'archived': { label: '已归档', color: '#94A3B8' },
  };
  const LEAD_SOURCE = { 'chat': '智能体', 'commercial_page': '商业页' };

  function renderLeads(items) {
    const tbody = document.getElementById('leads-tbody');
    if (!tbody) return;
    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 24px; color: var(--gray);">暂无留资</td></tr>';
      return;
    }
    tbody.innerHTML = items.map(l => {
      const st = LEAD_STATUS[l.status] || { label: l.status, color: '#94A3B8' };
      const contact = [l.phone, l.email].filter(Boolean).map(escapeHtml).join(' / ') || '—';
      return `
      <tr>
        <td style="white-space:nowrap;">${formatDate(l.created_at)}</td>
        <td>${escapeHtml(l.name || '—')}</td>
        <td>${contact}</td>
        <td>${escapeHtml(l.company || '—')}</td>
        <td>${escapeHtml(l.intent || '—')}</td>
        <td class="lead-note-cell">${escapeHtml(l.note || '—')}</td>
        <td style="font-size:12px;">${LEAD_SOURCE[l.source] || escapeHtml(l.source)}</td>
        <td>
          <span class="lead-status-badge" style="background:${st.color};">${st.label}</span>
          <div style="margin-top:6px;">
            ${l.status !== 'contacted'
              ? `<button class="btn-mini" onclick="window.MAXKB_ADMIN.markLead('${l.id}', 'contacted')">标记已联系</button>` : ''}
            ${l.status !== 'converted'
              ? `<button class="btn-mini btn-success" onclick="window.MAXKB_ADMIN.markLead('${l.id}', 'converted')">标记成交</button>` : ''}
          </div>
        </td>
      </tr>`;
    }).join('');
  }

  async function markLead(id, status) {
    try {
      await window.api.adminUpdateLeadStatus(id, status);
      await Promise.all([loadChatStats(), loadLeads()]);
    } catch (e) {
      alert('更新失败：' + (e.message || e));
    }
  }

  // ============ 课程管理 ============

  const COURSE_CAT = { course: '主课程', topic: '专题', practice: '实验', scenario: '场景实战' };
  const COURSE_LEVEL = { beginner: '入门', intermediate: '进阶', advanced: '高级' };
  const COURSE_PLAN = { free: '体验会员', standard: '标准会员', flagship: '旗舰会员' };

  async function loadCourses() {
    const tbody = document.getElementById('courses-tbody');
    if (!tbody) return;
    try {
      const r = await window.api.adminCourses();
      renderCourses(r.items || []);
    } catch (e) {
      console.error('loadCourses failed:', e);
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 24px; color: #EF4444;">加载失败：' + escapeHtml(e.message) + '</td></tr>';
    }
  }

  function renderCourses(items) {
    const tbody = document.getElementById('courses-tbody');
    if (!tbody) return;
    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 24px; color: var(--gray);">还没有课程</td></tr>';
      return;
    }
    tbody.innerHTML = items.map(c => `
      <tr${c.is_published ? '' : ' style="opacity:.55"'}>
        <td>
          <strong>${escapeHtml(c.icon || '')} ${escapeHtml(c.title)}</strong>
          <div style="font-size:11.5px; color:var(--gray);">${escapeHtml(c.slug)}</div>
        </td>
        <td>${escapeHtml(COURSE_CAT[c.category] || c.category)}</td>
        <td>${escapeHtml(COURSE_LEVEL[c.level] || c.level)}</td>
        <td><span class="plan-badge" style="background:${c.min_plan === 'flagship' ? '#5B2EBF' : c.min_plan === 'standard' ? '#8B5CF6' : '#94A3B8'};">${escapeHtml(COURSE_PLAN[c.min_plan] || c.min_plan)}</span></td>
        <td>${c.lessons_total || 0}</td>
        <td>${c.students || 0}</td>
        <td>${c.is_published
          ? '<span class="status-badge" style="background:#34D399;">已发布</span>'
          : '<span class="status-badge" style="background:#94A3B8;">已下架</span>'}</td>
        <td class="actions">
          <button class="btn-mini" onclick="window.MAXKB_ADMIN.editCourse('${c.id}')">编辑</button>
          <button class="btn-mini" onclick="window.MAXKB_ADMIN.courseLessons('${c.id}')">课时</button>
          ${c.is_published
            ? `<button class="btn-mini btn-danger" onclick="window.MAXKB_ADMIN.unpublishCourse('${c.id}', '${escapeHtml(c.title)}')">下架</button>`
            : ''}
        </td>
      </tr>
    `).join('');
  }

  // ---------- 弹窗 ----------
  function openCourseModal(course) {
    const modal = document.getElementById('course-modal');
    if (!modal) return;
    document.getElementById('cm-id').value = course ? course.id : '';
    document.getElementById('cm-slug').value = course ? course.slug : '';
    document.getElementById('cm-slug').disabled = !!course;   // slug 创建后不可改
    document.getElementById('cm-icon').value = course ? (course.icon || '📘') : '📘';
    document.getElementById('cm-title-in').value = course ? course.title : '';
    document.getElementById('cm-subtitle').value = course ? (course.subtitle || '') : '';
    document.getElementById('cm-description').value = course ? (course.description || '') : '';
    document.getElementById('cm-category').value = course ? course.category : 'course';
    document.getElementById('cm-level').value = course ? course.level : 'beginner';
    document.getElementById('cm-min-plan').value = course ? course.min_plan : 'standard';
    document.getElementById('cm-duration').value = course ? (course.duration || '') : '';
    document.getElementById('cm-lessons-count').value = course ? (course.lessons_count || 0) : 0;
    document.getElementById('cm-price').value = course ? (course.price || 0) : 0;
    document.getElementById('cm-sort').value = course ? (course.sort_order || 0) : 0;
    document.getElementById('cm-published').checked = course ? !!course.is_published : true;
    document.getElementById('cm-title').textContent = course ? '编辑课程' : '新建课程';
    document.getElementById('cm-lessons-wrap').style.display = 'none';
    modal.classList.add('open');
  }

  function closeCourseModal() {
    const modal = document.getElementById('course-modal');
    if (modal) modal.classList.remove('open');
  }

  async function saveCourse(e) {
    e.preventDefault();
    const id = document.getElementById('cm-id').value;
    const data = {
      title: document.getElementById('cm-title-in').value.trim(),
      subtitle: document.getElementById('cm-subtitle').value.trim(),
      description: document.getElementById('cm-description').value.trim(),
      icon: document.getElementById('cm-icon').value.trim() || '📘',
      category: document.getElementById('cm-category').value,
      level: document.getElementById('cm-level').value,
      min_plan: document.getElementById('cm-min-plan').value,
      duration: document.getElementById('cm-duration').value.trim(),
      lessons_count: Number(document.getElementById('cm-lessons-count').value) || 0,
      price: Number(document.getElementById('cm-price').value) || 0,
      sort_order: Number(document.getElementById('cm-sort').value) || 0,
      is_published: document.getElementById('cm-published').checked,
    };
    const btn = document.getElementById('cm-save');
    btn.disabled = true;
    btn.textContent = '保存中…';
    try {
      if (id) {
        await window.api.adminUpdateCourse(id, data);
      } else {
        data.slug = document.getElementById('cm-slug').value.trim();
        await window.api.adminCreateCourse(data);
      }
      alert('✅ 已保存');
      closeCourseModal();
      loadCourses();
    } catch (err) {
      alert('保存失败：' + (err.message || err));
    } finally {
      btn.disabled = false;
      btn.textContent = '保存';
    }
  }

  async function editCourse(id) {
    try {
      const r = await window.api.adminCourse(id);
      openCourseModal(r.course);
      await renderLessons(id);
    } catch (e) {
      alert('加载失败：' + (e.message || e));
    }
  }

  async function courseLessons(id) {
    try {
      const r = await window.api.adminCourse(id);
      openCourseModal(r.course);
      await renderLessons(id);
    } catch (e) {
      alert('加载失败：' + (e.message || e));
    }
  }

  async function renderLessons(courseId) {
    const wrap = document.getElementById('cm-lessons-wrap');
    const box = document.getElementById('cm-lessons');
    if (!wrap || !box) return;
    wrap.style.display = '';
    try {
      const r = await window.api.adminCourse(courseId);
      const ls = r.lessons || [];
      box.innerHTML = ls.length
        ? ls.map(l => `
          <div class="adm-lesson-row">
            <div class="lt">
              <div>${escapeHtml(l.title)}</div>
              <div class="sd">${escapeHtml(l.kind || 'doc')} · ${escapeHtml(l.duration || '—')} · ${escapeHtml(COURSE_PLAN[l.min_plan] || l.min_plan)}${l.resource_slug ? ' · 📎 ' + escapeHtml(l.resource_slug) : ''}</div>
            </div>
            <button class="btn-mini btn-danger" onclick="window.MAXKB_ADMIN.deleteLesson('${l.id}', '${escapeHtml(l.title)}')">删除</button>
          </div>`).join('')
        : '<div style="color:var(--gray);font-size:13px;padding:8px 0">还没有课时，用下方表单添加</div>';
    } catch (e) {
      box.innerHTML = '<div style="color:#EF4444;font-size:13px">加载失败：' + escapeHtml(e.message) + '</div>';
    }
  }

  async function addLesson() {
    const courseId = document.getElementById('cm-id').value;
    if (!courseId) { alert('请先保存课程'); return; }
    const title = document.getElementById('cl-title').value.trim();
    if (!title) { alert('请填写课时标题'); return; }
    const btn = document.getElementById('cl-add');
    btn.disabled = true;
    try {
      await window.api.adminAddLesson(courseId, {
        title,
        description: document.getElementById('cl-desc').value.trim(),
        kind: document.getElementById('cl-kind').value,
        duration: document.getElementById('cl-duration').value.trim(),
        min_plan: document.getElementById('cl-min-plan').value,
        resource_slug: document.getElementById('cl-resource').value.trim(),
      });
      document.getElementById('cl-title').value = '';
      document.getElementById('cl-desc').value = '';
      document.getElementById('cl-resource').value = '';
      await renderLessons(courseId);
      loadCourses();
    } catch (e) {
      alert('添加失败：' + (e.message || e));
    } finally {
      btn.disabled = false;
    }
  }

  async function deleteLesson(id, title) {
    if (!confirm('确认删除课时「' + title + '」？')) return;
    try {
      await window.api.adminDeleteLesson(id);
      await renderLessons(document.getElementById('cm-id').value);
      loadCourses();
    } catch (e) {
      alert('删除失败：' + (e.message || e));
    }
  }

  async function unpublishCourse(id, title) {
    if (!confirm('确认下架课程「' + title + '」？下架后学生将看不到该课程。')) return;
    try {
      await window.api.adminUnpublishCourse(id);
      loadCourses();
    } catch (e) {
      alert('下架失败：' + (e.message || e));
    }
  }

  // ============ 工具 ============
  let currentUserList = [];

  const _origRender = renderUserTable;
  renderUserTable = function (items) { currentUserList = items; _origRender(items); };

  function formatDate(d) {
    if (!d) return '—';
    const dt = new Date(d);
    if (isNaN(dt)) return d;
    return dt.toISOString().slice(0, 16).replace('T', ' ');
  }

  function escapeHtml(s) {
    // ⚠️ 原实现把替换目标写成了原字符本身（'&': '&'），实际等于没转义，
    //    存在存储型 XSS 风险。已改为真实实体映射。
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function planName(id) {
    return ({ 'free': '体验', 'standard': '标准 ¥99', 'flagship': '旗舰 ¥299' })[id] || id;
  }

  // ============ 初始化 ============
  document.addEventListener('DOMContentLoaded', async () => {
    // 检查是否已登录 + 是 admin
    if (window.MAXKB_API_TOKEN.get()) {
      try {
        const r = await window.api.me();
        window.MAXKB_API_USER.set(r.user);
        if (r.user.role === 'admin') {
          showAdmin();
          await refreshAll();
        } else {
          showLogin();
          document.getElementById('admin-error').textContent = '⚠️ 当前账号 ' + r.user.email + ' 不是管理员';
          window.api.logout();
        }
      } catch (e) {
        showLogin();
      }
    } else {
      showLogin();
    }

    // 绑定登录按钮
    const loginBtn = document.getElementById('admin-login-btn');
    if (loginBtn) loginBtn.addEventListener('click', doLogin);
    const pwdInput = document.getElementById('admin-password');
    if (pwdInput) pwdInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') doLogin(); });

    // 刷新按钮
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', refreshAll);

    // 搜索
    const searchBtn = document.getElementById('search-btn');
    if (searchBtn) searchBtn.addEventListener('click', doSearch);
    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') doSearch(); });

    // 导出
    const exportBtn = document.getElementById('export-btn');
    if (exportBtn) exportBtn.addEventListener('click', exportCSV);

    // 留资看板刷新
    const refreshLeadsBtn = document.getElementById('refresh-leads-btn');
    if (refreshLeadsBtn) refreshLeadsBtn.addEventListener('click', function () {
      loadChatStats(); loadLeads();
    });

    // 登出
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', () => {
      window.api.logout(); showLogin();
    });
  });

  // 暴露给 HTML 内嵌按钮调用
  window.MAXKB_ADMIN = {
    loadUsers, upgrade, downgrade, ban, unban, exportCSV, doSearch, loadStats, loadLogs, refreshAll,
    loadChatStats, loadLeads, markLead,
    loadCourses, editCourse, courseLessons, saveCourse, addLesson, deleteLesson,
    unpublishCourse, openCourseModal, closeCourseModal,
  };
  document.addEventListener('DOMContentLoaded', function () {
    const form = document.getElementById('course-form');
    if (form) form.addEventListener('submit', saveCourse);
    const nb = document.getElementById('new-course-btn');
    if (nb) nb.addEventListener('click', function () { openCourseModal(null); });
    const cc = document.getElementById('cm-cancel');
    if (cc) cc.addEventListener('click', closeCourseModal);
    const al = document.getElementById('cl-add');
    if (al) al.addEventListener('click', addLesson);
    const rb = document.getElementById('refresh-courses-btn');
    if (rb) rb.addEventListener('click', loadCourses);
    const modal = document.getElementById('course-modal');
    if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) closeCourseModal(); });
  });
})();
