/**
 * 课程市场路由（Marketplace · 商业化核心）
 *
 * 定位（2027-01-01，参考 edu.tksai.com/market 的市场机制）：
 *   市场分两层：
 *     · 发现层（公开）—— 课程卡片、封面、标签、销量/浏览量、评分、价格
 *        未登录可见，用于「逛市场 → 产生购买意图」
 *     · 内容层（受控）—— 课时列表、课时内容、下载地址、购买/选课
 *        未登录一律不可见，且**后端强制**，前端隐藏只��体验
 *
 * 登录态三态：
 *   访客（未登录）   → 只有发现层 + 「登录后查看」引导
 *   学员（已登录）   → 发现层 + 已解锁课程的课时列表 + 可选课
 *   学员（等级不足） → 发现层 + 明确的升级/购买提示（不泄露课时）
 *
 * 商业化闭环：
 *   免费课 → 登录即可选课（enroll）
 *   付费课 → 登录后下单（order）→ 支付（pay）→ 自动开通 enrollment
 *
 * ⚠️ 路由顺序：具体路径必须在 /:slug 之前注册。
 */

import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';
import { authRequired } from '../middleware/auth.js';

const r = Router();

const PLAN_LEVEL = { free: 0, standard: 1, flagship: 2 };
const PLAN_LABEL = { free: '体验会员', standard: '标准会员', flagship: '旗舰会员' };

/** 从 token 解析当前用户（可选 —— 未登录返回 null） */
async function currentUser(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await pool.query(
      `SELECT id, email, role, plan_id, status FROM users WHERE id=$1`, [payload.sub]);
    const u = rows[0];
    if (!u || u.status !== 'active') return null;
    return u;
  } catch (e) {
    return null;
  }
}

function orderNo() {
  const d = new Date();
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const ts = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const rand = Math.floor(Math.random() * 1e6).toString().padStart(6, '0');
  return `MK${ts}${rand}`;
}

// ══════════════════════════════════════════════════════════
// 1. 元数据（筛选维度）—— 公开
// ══════════════════════════════════════════════════════════

/**
 * GET /api/market/meta
 * 市场筛选维度：分类 / 难度 / 标签 / 价格区间 / 会员等级
 */
r.get('/meta', async (_req, res, next) => {
  try {
    const { rows: cats } = await pool.query(
      `SELECT c.category, COUNT(*)::int AS n
         FROM courses c
        WHERE c.is_published = TRUE AND c.publish_status = 'published'
          AND (c.publish_at IS NULL OR c.publish_at <= NOW())
        GROUP BY c.category ORDER BY c.category`);

    const { rows: tags } = await pool.query(
      `SELECT t.tag, COUNT(*)::int AS n
         FROM course_tags t
         JOIN courses c ON c.id = t.course_id
        WHERE c.is_published = TRUE AND c.publish_status = 'published'
          AND (c.publish_at IS NULL OR c.publish_at <= NOW())
        GROUP BY t.tag ORDER BY n DESC, t.tag LIMIT 40`);

    const { rows: agg } = await pool.query(
      `SELECT
          COUNT(*)::int AS total_courses,
          COUNT(*) FILTER (WHERE price = 0)::int AS free_courses,
          COUNT(*) FILTER (WHERE price > 0)::int AS paid_courses,
          COALESCE(SUM(lessons_count), 0)::int AS total_lessons,
          COALESCE(MAX(price), 0)::int AS max_price
         FROM courses WHERE is_published=TRUE AND publish_status='published' AND (publish_at IS NULL OR publish_at <= NOW())`);

    const { rows: sagg } = await pool.query(
      `SELECT COALESCE(SUM(s.sales),0)::int AS total_sales,
              COALESCE(SUM(s.views),0)::int AS total_views
         FROM course_stats s
         JOIN courses c ON c.id = s.course_id
        WHERE c.is_published = TRUE AND c.publish_status = 'published' AND (c.publish_at IS NULL OR c.publish_at <= NOW())`);

    res.json({
      ok: true,
      categories: cats.map(x => ({ id: x.category, count: x.n })),
      tags: tags.map(x => ({ tag: x.tag, count: x.n })),
      levels: [
        { id: 'beginner', name: '入门' },
        { id: 'intermediate', name: '进阶' },
        { id: 'advanced', name: '高级' },
      ],
      plans: [
        { id: 'free', name: PLAN_LABEL.free, level: 0 },
        { id: 'standard', name: PLAN_LABEL.standard, level: 1 },
        { id: 'flagship', name: PLAN_LABEL.flagship, level: 2 },
      ],
      stats: {
        ...agg[0],
        ...sagg[0],
      },
    });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 2. 市场列表（公开发现层）
// ══════════════════════════════════════════════════════════

/**
 * GET /api/market/courses
 * query:
 *   category  分类        level     难度
 *   tag       标签        plan      会员等级门槛
 *   price     free | paid | all
 *   sort      latest | sales | views | popular
 *   enrolled  1 = 只看已选
 *   q         关键词
 */
r.get('/courses', async (req, res, next) => {
  try {
    const user = await currentUser(req);
    const { category, level, tag, plan, price, sort = 'latest', enrolled, q } = req.query;

    const args = [];
    const conds = [`c.is_published = TRUE AND c.publish_status = 'published' AND (c.publish_at IS NULL OR c.publish_at <= NOW()) AND c.publish_status = 'published' AND (c.publish_at IS NULL OR c.publish_at <= NOW())`];

    if (category && category !== 'all') { args.push(category); conds.push(`c.category = $${args.length}`); }
    if (level && level !== 'all')     { args.push(level);     conds.push(`c.level = $${args.length}`); }
    if (plan && plan !== 'all') {
      args.push(plan);
      conds.push(`(c.min_plan = $${args.length} OR c.price > 0)`);
    }
    if (price === 'free')      conds.push(`c.price = 0`);
    if (price === 'paid')      conds.push(`c.price > 0`);
    if (q) {
      args.push(`%${String(q).trim()}%`);
      conds.push(`(c.title ILIKE $${args.length} OR c.subtitle ILIKE $${args.length}
                   OR c.description ILIKE $${args.length})`);
    }
    if (tag && tag !== 'all') {
      args.push(tag);
      conds.push(`EXISTS (SELECT 1 FROM course_tags t WHERE t.course_id = c.id AND t.tag = $${args.length})`);
    }

    // ⚠️ 2027-01-02 修：原来「已选课」过滤是拼在 ORDER BY 之后的 ——
    //   sql += " ORDER BY ..." 之后又 sql += " AND EXISTS (...)"，
    //   最终 SQL 变成 "ORDER BY c.sort_order ASC AND EXISTS (...)"，
    //   PostgreSQL 直接报 syntax error at or near "AND"，
    //   页面上表现为「加载失败」。现在把过滤条件并进 conds，ORDER BY 永远在最后。
    if (enrolled === '1' && user) {
      args.push(user.id);
      conds.push(`EXISTS (SELECT 1 FROM enrollments e
                     WHERE e.course_id = c.id AND e.user_id = $${args.length})`);
    }

    // 排序
    const ORDER = {
      latest:  `c.created_at DESC, c.sort_order ASC`,
      sales:   `sales DESC, c.sort_order ASC`,
      views:   `views DESC, c.sort_order ASC`,
      popular: `(COALESCE(s.sales,0) * 3 + COALESCE(s.views,0) * 0.2) DESC, c.sort_order ASC`,
    };

    const sql = `
      SELECT c.id, c.slug, c.title, c.subtitle, c.description, c.icon, c.cover_url,
             c.category, c.level, c.lessons_count, c.duration, c.min_plan,
             c.price, c.sort_order, c.created_at, c.updated_at,
             COALESCE(s.views, 0)    AS views,
             COALESCE(s.sales, 0)    AS sales,
             COALESCE(s.enrollments,0) AS enroll_cnt,
             COALESCE(s.rating, 5.0) AS rating,
             COALESCE(s.rating_count,0) AS rating_count,
             (SELECT COUNT(*) FROM course_tags t WHERE t.course_id = c.id)::int AS tag_count
        FROM courses c
        LEFT JOIN course_stats s ON s.course_id = c.id
       WHERE ${conds.join(' AND ')}
       ORDER BY ${ORDER[sort] || ORDER.latest}`;

    const { rows } = await pool.query(sql, args);
    const userLevel = user ? (PLAN_LEVEL[user.plan_id] ?? 0) : -1;
    const loggedIn = !!user;

    // 已购买/已选集合
    const enrolledMap = {};
    const paidMap = {};
    if (user && rows.length) {
      const { rows: er } = await pool.query(
        `SELECT course_id, status, progress FROM enrollments WHERE user_id=$1`, [user.id]);
      for (const e of er) enrolledMap[e.course_id] = e;
      const { rows: or } = await pool.query(
        `SELECT course_id, status FROM course_orders WHERE user_id=$1 AND status='paid'`, [user.id]);
      for (const o of or) paidMap[o.course_id] = o;
    }

    // 标签批量取
    const tagMap = {};
    if (rows.length) {
      const { rows: tr } = await pool.query(
        `SELECT course_id, tag FROM course_tags WHERE course_id = ANY($1::uuid[])
            ORDER BY sort_order, tag`, [rows.map(c => c.id)]);
      for (const t of tr) (tagMap[t.course_id] ||= []).push(t.tag);
    }

    const cards = rows.map(c => {
      const userLevelOk = userLevel >= (PLAN_LEVEL[c.min_plan] ?? 0);
      const owned = !!enrolledMap[c.id] && enrolledMap[c.id].status !== 'dropped';
      const paid = !!paidMap[c.id];
      // 付费课：已购买 或 会员等级达标 → 可看课时
      const unlocked = owned || paid || userLevelOk;
      return {
        id: c.id, slug: c.slug, title: c.title, subtitle: c.subtitle,
        icon: c.icon, cover_url: c.cover_url, category: c.category,
        level: c.level, lessons_count: c.lessons_count, duration: c.duration,
        min_plan: c.min_plan, price: c.price,
        tags: tagMap[c.id] || [],
        views: c.views, sales: c.sales, enrollCount: c.enroll_cnt,
        rating: Number(c.rating), ratingCount: c.rating_count,
        // 访客只给摘要
        description: loggedIn ? c.description : (c.subtitle || (c.description || '').slice(0, 60)),
        locked: !unlocked,
        owned, paid, enrolled: owned,
        progress: enrolledMap[c.id]?.progress || 0,
        enrollment_status: enrolledMap[c.id]?.status || null,
        lessons: null,   // 列表接口不返回课时，避免泄露
      };
    });

    res.json({
      ok: true, loggedIn,
      userEmail: user?.email || null,
      plan: user?.plan_id || null,
      userLevel,
      isAdmin: user?.role === 'admin',
      items: cards, total: cards.length,
      sort,
    });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 3. 课程详情（内容层受控）
// ══════════════════════════════════════════════════════════

/**
 * GET /api/market/courses/:slug
 * 未登录 → 只返回卡片信息（description 截断、lessons=null）
 * 已登录但等级不足 → 返回 locked=true + 升级引导，不返回课时
 */
r.get('/courses/:slug', async (req, res, next) => {
  try {
    const user = await currentUser(req);
    const { rows } = await pool.query(
      `SELECT c.*, COALESCE(s.views,0) AS views, COALESCE(s.sales,0) AS sales,
              COALESCE(s.enrollments,0) AS enroll_cnt,
              COALESCE(s.rating,5.0) AS rating, COALESCE(s.rating_count,0) AS rating_count
         FROM courses c
         LEFT JOIN course_stats s ON s.course_id = c.id
        WHERE c.slug=$1 AND c.is_published = TRUE AND c.publish_status = 'published' AND (c.publish_at IS NULL OR c.publish_at <= NOW()) AND c.publish_status = 'published' AND (c.publish_at IS NULL OR c.publish_at <= NOW())`, [req.params.slug]);
    const c = rows[0];
    if (!c) return res.status(404).json({ error: '课程不存在或已下架' });

    const userLevel = user ? (PLAN_LEVEL[user.plan_id] ?? 0) : -1;
    const levelOk = userLevel >= (PLAN_LEVEL[c.min_plan] ?? 0);

    let enrollment = null, order = null, owned = false, paid = false;
    if (user) {
      const { rows: er } = await pool.query(
        `SELECT status, progress, enrolled_at FROM enrollments WHERE user_id=$1 AND course_id=$2`,
        [user.id, c.id]);
      enrollment = er[0] || null;
      owned = !!enrollment && enrollment.status !== 'dropped';
      const { rows: or } = await pool.query(
        `SELECT order_no, amount, status, paid_at FROM course_orders
          WHERE user_id=$1 AND course_id=$2 AND status='paid'`, [user.id, c.id]);
      order = or[0] || null;
      paid = !!order;
    }

    // 未登录 / 等级不足且未购买 → 内容层锁死
    const unlocked = !!user && (levelOk || owned || paid);

    let lessons = null;
    let lessonProgress = {};
    if (unlocked) {
      const { rows: ls } = await pool.query(
        `SELECT id, title, description, kind, content_url, duration, resource_slug, min_plan, sort_order
           FROM course_lessons WHERE course_id=$1 AND is_published=TRUE AND publish_status='published' AND publish_status='published'
          ORDER BY sort_order ASC, id ASC`, [c.id]);
      lessons = ls;

      if (user) {
        const { rows: lp } = await pool.query(
          `SELECT lesson_id, completed FROM lesson_progress WHERE user_id=$1`, [user.id]);
        lessonProgress = Object.fromEntries(lp.map(p => [p.lesson_id, p.completed]));
      }
    }

    const { rows: tr } = await pool.query(
      `SELECT tag FROM course_tags WHERE course_id=$1 ORDER BY sort_order, tag`, [c.id]);

    // 浏览量 +1（仅未登录访客计入市场曝光；登录用户浏览不重复计入）
    if (!user) {
      await pool.query(
        `UPDATE course_stats SET views = views + 1, updated_at=NOW() WHERE course_id=$1`, [c.id]);
    }

    res.json({
      ok: true,
      loggedIn: !!user,
      plan: user?.plan_id || null,
      userLevel,
      requiredPlan: c.min_plan,
      requiredPlanLabel: PLAN_LABEL[c.min_plan] || c.min_plan,
      locked: !unlocked,
      course: {
        id: c.id, slug: c.slug, title: c.title,
        subtitle: c.subtitle,
        description: unlocked ? c.description : (c.subtitle || (c.description || '').slice(0, 60)),
        icon: c.icon, cover_url: c.cover_url, category: c.category,
        level: c.level, lessons_count: c.lessons_count, duration: c.duration,
        min_plan: c.min_plan, price: c.price,
        views: c.views, sales: c.sales, enrollCount: c.enroll_cnt,
        rating: Number(c.rating), ratingCount: c.rating_count,
        tags: tr.map(t => t.tag),
        created_at: c.created_at,
      },
      lessons: unlocked ? lessons.map(l => ({ ...l, completed: !!lessonProgress[l.id] })) : null,
      enrollment,
      order,
      owned, paid,
      canEnroll: !!user && (levelOk || paid),
      needsPurchase: !!user && c.price > 0 && !paid && !owned,
    });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 4. 交易：下单 / 支付 / 取消
// ══════════════════════════════════════════════════════════

/**
 * POST /api/market/orders
 * body: { courseId }
 * 免费课 → 直接开通 enrollment；付费课 → 创建 pending 订单
 */
r.post('/orders', authRequired, async (req, res, next) => {
  try {
    const { courseId } = req.body || {};
    if (!courseId) return res.status(400).json({ error: '缺少 courseId' });

    const { rows: urows } = await pool.query(
      `SELECT id, plan_id, status FROM users WHERE id=$1`, [req.user.sub]);
    const u = urows[0];
    if (!u || u.status !== 'active') return res.status(403).json({ error: '账户不可用' });

    const { rows: crows } = await pool.query(
      `SELECT id, slug, title, min_plan, price FROM courses WHERE id=$1 AND is_published=TRUE AND publish_status='published' AND publish_status='published' AND (publish_at IS NULL OR publish_at <= NOW())`,
      [courseId]);
    const course = crows[0];
    if (!course) return res.status(404).json({ error: '课程不存在或已下架' });

    // 已拥有 → 幂等返回
    const { rows: er } = await pool.query(
      `SELECT id, status FROM enrollments WHERE user_id=$1 AND course_id=$2`, [u.id, course.id]);
    if (er[0] && er[0].status !== 'dropped') {
      return res.json({ ok: true, alreadyOwned: true, courseTitle: course.title, enrolled: true });
    }
    // 已支付订单
    const { rows: paid } = await pool.query(
      `SELECT order_no FROM course_orders WHERE user_id=$1 AND course_id=$2 AND status='paid'`,
      [u.id, course.id]);
    if (paid[0]) {
      return res.json({ ok: true, alreadyPaid: true, orderNo: paid[0].order_no, courseTitle: course.title });
    }

    const userLevel = PLAN_LEVEL[u.plan_id] ?? 0;
    const levelOk = userLevel >= (PLAN_LEVEL[course.min_plan] ?? 0);

    // 免费课：会员等级达标即可直接选课
    if (course.price === 0) {
      if (!levelOk) {
        return res.status(402).json({
          error: '会员等级不足，无法选择该课程',
          required_plan: course.min_plan,
          current_plan: u.plan_id,
        });
      }
      const { rows: ins } = await pool.query(
        `INSERT INTO enrollments (user_id, course_id)
         VALUES ($1,$2)
         ON CONFLICT (user_id, course_id) DO UPDATE SET status='active', updated_at=NOW()
         RETURNING id, status, progress`,
        [u.id, course.id]);
      await pool.query(
        `UPDATE course_stats SET enrollments = enrollments + 1, sales = sales + 1, updated_at=NOW()
          WHERE course_id=$1`, [course.id]);
      return res.json({
        ok: true, free: true, enrolled: true,
        courseTitle: course.title, enrollment: ins[0],
      });
    }

    // 付费课：会员等级不够也可以单独购买（价格即购买凭证）
    const { rows: ins } = await pool.query(
      `INSERT INTO course_orders (order_no, user_id, course_id, amount, status)
       VALUES ($1,$2,$3,$4,'pending')
       RETURNING id, order_no, amount, status, created_at`,
      [orderNo(), u.id, course.id, course.price * 100]);
    res.json({
      ok: true, needsPayment: true,
      order: ins[0], courseTitle: course.title,
      price: course.price,
    });
  } catch (e) { next(e); }
});

/**
 * POST /api/market/orders/:orderNo/pay
 * 发起支付 —— 当前形态是线下收款（微信转账 → 管理员核对到账 → 自动开通）。
 *
 * ⚠️ 2027-01-01 修：原来这个接口直接 UPDATE status='paid' 并当场开通课程，
 *    等于「点一下『确认支付』就白拿付费课」—— 任何登录用户都能 0 元开通。
 *    现在它只返回线下收款指引，订单保持 pending。
 *    真正开通走管理员核对：POST /api/admin/orders/:orderNo/confirm
 *    （那里有 fulfillOrder()，带操作审计、退款对账、统计计数）。
 *    将来接入微信支付商户号时，只要改这一个接口（改成下单给网关、
 *    由网关异步回调走 confirm），前端不用动。
 */
r.post('/orders/:orderNo/pay', authRequired, async (req, res, next) => {
  try {
    const { rows: or } = await pool.query(
      `SELECT id, order_no, user_id, course_id, amount, status FROM course_orders
        WHERE order_no=$1 AND user_id=$2`, [req.params.orderNo, req.user.sub]);
    const order = or[0];
    if (!order) return res.status(404).json({ error: '订单不存在' });
    if (order.status === 'paid') {
      return res.json({ ok: true, alreadyPaid: true, orderNo: order.order_no });
    }
    if (order.status !== 'pending') {
      return res.status(400).json({ error: `订单状态为 ${order.status}，不可支付` });
    }

    const { rows: cr } = await pool.query(
      `SELECT title FROM courses WHERE id=$1`, [order.course_id]);
    const courseTitle = cr[0]?.title || '课程';

    // 不在这里开通课程 —— 收款未发生，开通就是白送。
    res.json({
      ok: true,
      needsPayment: true,
      method: 'offline_manual',
      orderNo: order.order_no,
      courseTitle,
      amount: order.amount / 100,
      payPage: `/pay.html?order=${encodeURIComponent(order.order_no)}`,
      message: '请按订单号备注完成微信转账，管理员核对到账后自动开通课程。',
    });
  } catch (e) { next(e); }
});

/**
 * POST /api/market/orders/:orderNo/cancel
 */
r.post('/orders/:orderNo/cancel', authRequired, async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      `UPDATE course_orders SET status='cancelled', updated_at=NOW()
        WHERE order_no=$1 AND user_id=$2 AND status='pending'`,
      [req.params.orderNo, req.user.sub]);
    if (!rowCount) return res.status(404).json({ error: '待支付订单不存在或已处理' });
    res.json({ ok: true, cancelled: true });
  } catch (e) { next(e); }
});

/**
 * GET /api/market/orders
 * 我的订单
 */
r.get('/orders', authRequired, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.order_no, o.amount, o.status, o.pay_method, o.paid_at, o.created_at,
              c.title, c.slug, c.icon, c.cover_url
         FROM course_orders o
         JOIN courses c ON c.id = o.course_id
        WHERE o.user_id=$1
        ORDER BY o.created_at DESC`, [req.user.sub]);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * POST /api/market/courses/:id/unenroll
 * 退课：enrollment 置 dropped。
 * ⚠️ 若该课程是通过**付费订单**购买的，退课需走退款流程（管理员操作），
 *    此处仅取消学习关系，已付订单不受影响（避免用户自助退款）。
 */
r.post('/courses/:id/unenroll', authRequired, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `UPDATE enrollments SET status='dropped', updated_at=NOW()
        WHERE user_id=$1 AND course_id=$2 AND status='active'
        RETURNING id`, [req.user.sub, req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: '未找到有效选课记录' });

    // 已购课程不回收销量计数（销量是成交数，不是当前在学数）
    res.json({ ok: true, dropped: 1 });
  } catch (e) { next(e); }
});

/**
 * GET /api/market/my-courses
 * 我的课程（学习中心）—— 已拥有 + 进度
 */
r.get('/my-courses', authRequired, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.id, c.slug, c.title, c.subtitle, c.icon, c.cover_url, c.category, c.level,
              c.lessons_count, c.duration, c.min_plan, c.price,
              e.status, e.progress, e.enrolled_at, e.last_lesson_id,
              COALESCE(s.sales,0) AS sales
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN course_stats s ON s.course_id = c.id
        WHERE e.user_id = $1 AND e.status <> 'dropped'
        ORDER BY e.enrolled_at DESC`, [req.user.sub]);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * POST /api/market/lessons/:id/progress
 * body: { completed: true|false }
 * 与旧接口 /api/courses/lessons/:id/progress 同语义，市场前端统一走这里。
 */
r.post('/lessons/:id/progress', authRequired, async (req, res, next) => {
  try {
    const { completed = true } = req.body || {};

    const { rows: lrows } = await pool.query(
      `SELECT id, course_id, min_plan FROM course_lessons WHERE id=$1 AND is_published=TRUE AND publish_status='published' AND publish_status='published' AND (publish_at IS NULL OR publish_at <= NOW())`,
      [req.params.id]);
    const lesson = lrows[0];
    if (!lesson) return res.status(404).json({ error: '课时不存在' });

    const { rows: urows } = await pool.query(
      `SELECT id, plan_id, status FROM users WHERE id=$1`, [req.user.sub]);
    const u = urows[0];
    if (!u || u.status !== 'active') return res.status(403).json({ error: '账户不可用' });

    // 权限判定：会员等级达标 OR 已购买
    const { rows: paid } = await pool.query(
      `SELECT 1 FROM course_orders WHERE user_id=$1 AND course_id=$2 AND status='paid'`,
      [u.id, lesson.course_id]);
    const levelOk = (PLAN_LEVEL[u.plan_id] ?? 0) >= (PLAN_LEVEL[lesson.min_plan] ?? 0);
    if (!levelOk && !paid[0]) {
      return res.status(402).json({ error: '会员等级不足', required_plan: lesson.min_plan });
    }

    // 必须已选课（免费课与已购课都要 enrollment）
    const { rows: erows } = await pool.query(
      `SELECT id FROM enrollments WHERE user_id=$1 AND course_id=$2 AND status='active'`,
      [u.id, lesson.course_id]);
    if (!erows[0]) {
      return res.status(403).json({ error: '请先选择该课程' });
    }

    await pool.query(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed, completed_at)
       VALUES ($1,$2,$3, CASE WHEN $3 THEN NOW() ELSE NULL END)
       ON CONFLICT (user_id, lesson_id)
       DO UPDATE SET completed = EXCLUDED.completed,
                     completed_at = EXCLUDED.completed_at,
                     updated_at = NOW()`,
      [u.id, lesson.id, !!completed]);

    const { rows: cnt } = await pool.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE lp.completed)::int AS done
         FROM course_lessons l
         LEFT JOIN lesson_progress lp
                ON lp.lesson_id = l.id AND lp.user_id = $2
        WHERE l.course_id = $1 AND l.is_published = TRUE AND l.publish_status = 'published'`,
      [lesson.course_id, u.id]);
    const total = cnt[0].total || 0;
    const done = cnt[0].done || 0;
    const progress = total ? Math.round((done / total) * 100) : 0;

    await pool.query(
      `UPDATE enrollments SET progress=$3, last_lesson_id=$4, updated_at=NOW()
        WHERE user_id=$1 AND course_id=$2`,
      [u.id, lesson.course_id, progress, lesson.id]);

    res.json({ ok: true, progress, completed: done, total });
  } catch (e) { next(e); }
});

/**
 * GET /api/market/my-progress
 */
r.get('/my-progress', authRequired, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT lp.lesson_id, lp.completed, lp.completed_at, lp.updated_at, l.course_id
         FROM lesson_progress lp
         JOIN course_lessons l ON l.id = lp.lesson_id
        WHERE lp.user_id = $1
        ORDER BY lp.updated_at DESC`, [req.user.sub]);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

export default r;
