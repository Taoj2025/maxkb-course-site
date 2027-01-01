/**
 * 站点设置路由
 *
 * 需求（2027-01-01）：完善后台管理能力。
 *   核心解决：联系方式/站点信息/SEO 目前硬编码在 23 个页面，改一次要改 23 处。
 *
 * 分层：
 *   GET  /api/site/settings         前台公开读取（只返回 is_public=true 的）
 *   GET  /api/site/settings/all     后台读取全部（需 admin）
 *   PUT  /api/site/settings         后台批量保存（需 admin）
 *   GET  /api/site/health           站点健康自检（需 admin）
 */

import { Router } from 'express';
import { pool } from '../db/pool.js';
import { authRequired } from '../middleware/auth.js';
import { adminRequired } from '../middleware/admin.js';

const r = Router();

const GROUP_LABEL = {
  contact: '联系方式',
  site:    '站点信息',
  seo:     'SEO 设置',
  social:  '社交与二维码',
  feature: '功能开关',
  footer:  '页脚',
  other:   '其他',
};

// ══════════════════════════════════════════════════════════
// 1. 公开读取（前台用）
// ══════════════════════════════════════════════════════════

/**
 * GET /api/site/settings
 * 只返回 is_public=true 的项，且只暴露 key/value（不含后台元信息）
 */
r.get('/settings', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT key, value FROM site_settings
        WHERE is_public = TRUE ORDER BY group_name, sort_order`);
    const out = {};
    for (const r0 of rows) out[r0.key] = r0.value;

    // 便于前端一次性判断功能开关
    const flags = {};
    for (const r0 of rows) {
      if (r0.key.startsWith('feature_')) flags[r0.key] = r0.value === 'true';
    }
    res.json({ ok: true, settings: out, flags });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 2. 后台读取
// ══════════════════════════════════════════════════════════

r.get('/settings/all', authRequired, adminRequired, async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT key, value, group_name, label, value_type, options, description,
              is_public, sort_order, updated_at, updated_by
         FROM site_settings ORDER BY group_name, sort_order`);

    // 按分组整理
    const groups = {};
    for (const r0 of rows) {
      const g = r0.group_name || 'other';
      if (!groups[g]) groups[g] = { key: g, label: GROUP_LABEL[g] || g, items: [] };
      groups[g].items.push(r0);
    }
    res.json({ ok: true, groups: Object.values(groups), items: rows });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 3. 后台保存
// ══════════════════════════════════════════════════════════

/**
 * PUT /api/site/settings
 * body: { settings: { key: value, ... } }
 * 只更新已存在的 key（不允许新增未定义项，防止写入垃圾数据）
 */
r.put('/settings', authRequired, adminRequired, async (req, res, next) => {
  try {
    const incoming = (req.body || {}).settings;
    if (!incoming || typeof incoming !== 'object') {
      return res.status(400).json({ error: '缺少 settings 对象' });
    }
    const keys = Object.keys(incoming);
    if (!keys.length) return res.status(400).json({ error: '没有要保存的项' });

    const { rows: known } = await pool.query(
      `SELECT key FROM site_settings WHERE key = ANY($1::text[])`, [keys]);
    const knownSet = new Set(known.map(k => k.key));
    const unknown = keys.filter(k => !knownSet.has(k));
    if (unknown.length) {
      return res.status(400).json({
        error: '存在未定义的配置项',
        unknown,
      });
    }

    for (const k of keys) {
      const v = incoming[k];
      await pool.query(
        `UPDATE site_settings SET value=$2, updated_at=NOW(), updated_by=$3 WHERE key=$1`,
        [k, v == null ? '' : String(v), req.user.email]);
    }

    // 记录审计
    try {
      await pool.query(
        `INSERT INTO admin_logs (admin_email, action, target_type, details, ip_address)
         VALUES ($1,'settings.update','site_settings',$2,$3)`,
        [req.user.email, JSON.stringify({ keys }), req.ip]);
    } catch (e) { /* 日志失败不影响保存 */ }

    res.json({ ok: true, updated: keys.length, keys });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 4. 站点健康自检
// ══════════════════════════════════════════════════════════

/**
 * GET /api/site/health
 * 巡检站点关键指标 —— 运维自检清单
 */
r.get('/health', authRequired, adminRequired, async (_req, res, next) => {
  try {
    const checks = [];

    // 1. 数据库连通
    try {
      await pool.query('SELECT 1');
      checks.push({ key: 'db', label: '数据库连通', passed: true, message: '正常' });
    } catch (e) {
      checks.push({ key: 'db', label: '数据库连通', passed: false, message: e.message });
    }

    // 2. 课程内容完备度
    const { rows: cs } = await pool.query(
      `SELECT c.id, c.slug, c.title, c.publish_status,
              (SELECT COUNT(*)::int FROM course_lessons l
                WHERE l.course_id=c.id AND l.is_published=TRUE) AS lessons,
              (SELECT COUNT(*)::int FROM course_lessons l
                JOIN course_lesson_contents cc ON cc.lesson_id=l.id
                WHERE l.course_id=c.id AND l.is_published=TRUE) AS with_content
         FROM courses c WHERE c.publish_status <> 'archived'`);
    const incomplete = cs.filter(c => c.lessons > 0 && c.with_content < c.lessons);
    checks.push({
      key: 'content', label: '课程内容完备',
      passed: incomplete.length === 0,
      message: incomplete.length === 0
        ? `${cs.length} 门课程内容齐备`
        : `${incomplete.length} 门课有课时无内容：${incomplete.map(c => c.title).join('、')}`,
    });

    // 3. 待支付订单积压
    const { rows: pend } = await pool.query(
      `SELECT COUNT(*)::int AS n, COALESCE(SUM(amount),0)::bigint AS cents
         FROM course_orders WHERE status='pending' AND created_at < NOW() - INTERVAL '1 day'`);
    checks.push({
      key: 'orders', label: '订单无积压',
      passed: pend[0].n === 0,
      message: pend[0].n === 0
        ? '无超过 24 小时的待支付订单'
        : `${pend[0].n} 笔订单待确认（合计 ¥${(pend[0].cents / 100).toFixed(2)}）`,
    });

    // 4. 定时发布任务健康
    const { rows: sched } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM course_publish_schedule
        WHERE executed_at IS NULL AND canceled_at IS NULL`);
    checks.push({
      key: 'schedule', label: '定时发布任务',
      passed: true,
      message: sched[0].n > 0 ? `${sched[0].n} 个待执行任务` : '无待执行任务',
    });

    // 5. 管理员账号数量
    const { rows: adm } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM users WHERE role='admin' AND status='active'`);
    checks.push({
      key: 'admin', label: '管理员账号',
      passed: adm[0].n >= 1,
      message: adm[0].n >= 1 ? `${adm[0].n} 个可用管理员` : '⚠️ 没有可用管理员账号',
    });

    // 6. 站点设置完整性
    const { rows: st } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM site_settings WHERE value = '' AND key LIKE 'contact_%'`);
    checks.push({
      key: 'settings', label: '联系方式已填写',
      passed: st[0].n === 0,
      message: st[0].n === 0 ? '联系方式完整' : `${st[0].n} 项联系方式为空`,
    });

    // 7. 内容死角（30 天无人访问）
    const { rows: cold } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM course_lessons l
        JOIN course_lesson_contents cc ON cc.lesson_id = l.id
       WHERE l.is_published = TRUE
         AND NOT EXISTS (SELECT 1 FROM access_logs al
                          WHERE al.lesson_id = l.id
                            AND al.created_at >= NOW() - INTERVAL '30 days')`);
    checks.push({
      key: 'cold', label: '内容覆盖情况',
      passed: true,   // 只是提示，不阻断
      message: cold[0].n === 0
        ? '所有课时近 30 天都有访问'
        : `${cold[0].n} 个课时近 30 天无人访问（可在访问记录看板查看）`,
    });

    // 8. 数据库体积
    const { rows: sz } = await pool.query(
      `SELECT pg_database_size(current_database())::bigint AS bytes`);
    const mb = Math.round(sz[0].bytes / 1024 / 1024);
    checks.push({
      key: 'size', label: '数据库体积',
      passed: mb < 2048,
      message: `${mb} MB`,
    });

    res.json({
      ok: true,
      passed: checks.filter(c => c.passed).length,
      total: checks.length,
      checks,
    });
  } catch (e) { next(e); }
});

export default r;
