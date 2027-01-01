/**
 * 课程内容路由（后台编辑 + 学员消费）
 *
 * 需求（2027-01-01）：课程骨架已有，但具体内容为空，
 *   需支持后台自助编辑，且内容形态多样：
 *     · 视频 → 粘贴链接（B站 / YouTube / 腾讯视频 等）
 *     · 文档 → 正文（Markdown）或来自其他平台的外链
 *     · 代码 → 代码块 + 仓库链接
 *     · 练习 → 作业说明 + 交付物
 *
 * 分两层接口：
 *   /api/content/...     学员消费（受付费墙保护）
 *   /api/admin/content/... 后台编辑（adminRequired）
 *
 * ⚠️ 路由顺序：具体路径必须在 /:slug 之类通配之前注册。
 */

import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';
import { authRequired } from '../middleware/auth.js';

const r = Router();

const PLAN_LEVEL = { free: 0, standard: 1, flagship: 2 };

/** 内容形态元数据（前端据此渲染表单） */
export const CONTENT_TYPES = {
  doc: {
    label: '图文正文',
    icon: '📄',
    hint: '支持 Markdown：标题、列表、表格、代码块、公式（$...$）',
    fields: ['content_body'],
  },
  video: {
    label: '视频',
    icon: '🎬',
    hint: '粘贴视频链接即可（B站 / YouTube / 腾讯视频 / 自建），系统自动解析可嵌入地址',
    fields: ['video_url'],
  },
  link: {
    label: '外部文档 / 链接',
    icon: '🔗',
    hint: '指向其他平台的文档、Notion、语雀、飞书等，学员点击跳转',
    fields: ['link_url', 'link_label'],
  },
  code: {
    label: '代码 / 仓库',
    icon: '💻',
    hint: '代码块正文 + 可选 Git 仓库链接',
    fields: ['content_body', 'code_language', 'repo_url'],
  },
  practice: {
    label: '练习 / 实验',
    icon: '🛠️',
    hint: '实验说明 + 交付物要求，可附数据集与脚本',
    fields: ['content_body', 'attachments'],
  },
  quiz: {
    label: '测验 / 题目',
    icon: '📝',
    hint: '选择题 / 判断题，用于章节自测',
    fields: ['content_body', 'questions'],
  },
};

/**
 * 视频链接解析：把用户粘贴的原始链接转成可嵌入播放的地址
 * 支持：B站(bilibili)、腾讯(v.qq.com)、YouTube、优酷、爱奇艺、直接 mp4
 */
export function parseVideoUrl(raw) {
  const url = String(raw || '').trim();
  if (!url) return null;
  let m;
  // B站：https://www.bilibili.com/video/BV1xx411c7mD  （也支持 ?p= 分 P）
  m = url.match(/bilibili\.com\/video\/(BV[0-9A-Za-z]+)/i);
  if (m) {
    const page = (url.match(/[?&]p=(\d+)/) || [])[1] || '1';
    return {
      provider: 'bilibili',
      url,
      pageUrl: `https://www.bilibili.com/video/${m[1]}`,
      embedUrl: `https://player.bilibili.com/player.html?bvid=${m[1]}&page=${page}&autoplay=0&high_quality=1`,
      page,
      note: 'B站视频将用 iframe 嵌入播放',
    };
  }
  // 腾讯视频：https://v.qq.com/x/cover/<id>.html
  m = url.match(/v\.qq\.com\/x\/cover\/([0-9A-Za-z]+)/i);
  if (m) {
    return {
      provider: 'tencent',
      url,
      pageUrl: url,
      embedUrl: `https://v.qq.com/txp/iframe/player.html?vid=${m[1]}`,
      note: '腾讯视频将用 iframe 嵌入播放',
    };
  }
  // YouTube：https://www.youtube.com/watch?v=ID 或 youtu.be/ID
  m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([0-9A-Za-z_-]{6,})/i);
  if (m) {
    return {
      provider: 'youtube',
      url,
      pageUrl: `https://www.youtube.com/watch?v=${m[1]}`,
      embedUrl: `https://www.youtube.com/embed/${m[1]}`,
      note: 'YouTube 视频将用 iframe 嵌入播放（国内可能不可达）',
    };
  }
  // 优酷 / 爱奇艺 → 不支持嵌入，给跳转
  m = url.match(/(youku\.com|iqiyi\.com)/i);
  if (m) {
    return { provider: 'other', url, pageUrl: url, embedUrl: null, note: '该平台不支持嵌入，将以新窗口打开' };
  }
  // 直链视频文件
  if (/\.(mp4|webm|ogg|m3u8)(\?|$)/i.test(url)) {
    return { provider: 'file', url, pageUrl: url, embedUrl: url, note: '直链视频，使用原生播放器' };
  }
  return { provider: 'other', url, pageUrl: url, embedUrl: null, note: '未识别的视频地址，将以新窗口打开' };
}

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
  } catch (e) { return null; }
}

// ══════════════════════════════════════════════════════════
// 1. 学员消费（受付费墙保护）
// ══════════════════════════════════════════════════════════

/**
 * GET /api/content/types
 * 内容形态元数据（前端渲染表单用）
 */
r.get('/types', (_req, res) => {
  res.json({ ok: true, types: CONTENT_TYPES });
});

/**
 * GET /api/content/lesson/:lessonId
 * 单课时内容（付费墙内）
 * 未解锁 → 404/403，不泄露内容
 */
r.get('/lesson/:lessonId', async (req, res, next) => {
  try {
    const user = await currentUser(req);
    const { rows: lrows } = await pool.query(
      `SELECT l.id, l.course_id, l.title, l.description, l.kind, l.duration,
              l.min_plan, l.sort_order, l.is_published,
              c.slug AS course_slug, c.title AS course_title
         FROM course_lessons l
         JOIN courses c ON c.id = l.course_id
        WHERE l.id = $1 AND l.is_published = TRUE AND l.publish_status = 'published'`, [req.params.lessonId]);
    const lesson = lrows[0];
    if (!lesson) return res.status(404).json({ error: '课时不存在' });

    // 权限：已登录 且（等级达标 或 已购该课 或 已选课）
    if (!user) {
      return res.status(401).json({
        error: '登录后查看课时内容',
        code: 'NEED_LOGIN',
        lesson: { id: lesson.id, title: lesson.title, course_slug: lesson.course_slug },
      });
    }
    const levelOk = (PLAN_LEVEL[user.plan_id] ?? 0) >= (PLAN_LEVEL[lesson.min_plan] ?? 0);
    let owned = false, paid = false;
    const { rows: er } = await pool.query(
      `SELECT status FROM enrollments WHERE user_id=$1 AND course_id=$2`, [user.id, lesson.course_id]);
    owned = !!er[0] && er[0].status !== 'dropped';
    const { rows: or } = await pool.query(
      `SELECT 1 FROM course_orders WHERE user_id=$1 AND course_id=$2 AND status='paid'`,
      [user.id, lesson.course_id]);
    paid = !!or[0];

    if (!levelOk && !owned && !paid) {
      return res.status(402).json({
        error: '会员等级不足，无法查看该课时内容',
        code: 'NEED_UPGRADE',
        required_plan: lesson.min_plan,
        lesson: { id: lesson.id, title: lesson.title, course_slug: lesson.course_slug },
      });
    }

    const { rows: cr } = await pool.query(
      `SELECT content_type, content_body, content_json, attachments, estimated_minutes, allow_download
         FROM course_lesson_contents WHERE lesson_id=$1`, [lesson.id]);
    const c = cr[0] || null;

    // 进度
    let completed = false;
    const { rows: lp } = await pool.query(
      `SELECT completed FROM lesson_progress WHERE user_id=$1 AND lesson_id=$2`,
      [user.id, lesson.id]);
    completed = !!(lp[0] && lp[0].completed);

    res.json({
      ok: true,
      lesson: {
        id: lesson.id, title: lesson.title, description: lesson.description,
        kind: lesson.kind, duration: lesson.duration, min_plan: lesson.min_plan,
        sort_order: lesson.sort_order,
        course_slug: lesson.course_slug, course_title: lesson.course_title,
        completed,
      },
      content: c ? {
        type: c.content_type,
        body: c.content_body,
        data: c.content_json || {},
        attachments: c.attachments || [],
        estimatedMinutes: c.estimated_minutes,
        allowDownload: c.allow_download,
      } : {
        type: 'doc', body: '', data: {}, attachments: [],
        estimatedMinutes: 0, allowDownload: true,
        empty: true,
      },
    });
  } catch (e) { next(e); }
});

/**
 * GET /api/content/course/:slug
 * 一门课的完整内容树（目录 + 各课时内容摘要）
 * 未解锁 → 目录可见，正文不可见（与市场页口径一致）
 */
r.get('/course/:slug', async (req, res, next) => {
  try {
    const user = await currentUser(req);
    const { rows: crows } = await pool.query(
      // 可见性规则（与 market.js 一致）：已发布 + 状态为 published + 定时上线时间已到
      `SELECT id, title, min_plan, price FROM courses
        WHERE slug=$1 AND is_published=TRUE AND publish_status='published' AND publish_status='published'
          AND (publish_at IS NULL OR publish_at <= NOW())`,
      [req.params.slug]);
    const course = crows[0];
    if (!course) return res.status(404).json({ error: '课程不存在' });

    const levelOk = user ? (PLAN_LEVEL[user.plan_id] ?? 0) >= (PLAN_LEVEL[course.min_plan] ?? 0) : false;
    let owned = false, paid = false;
    if (user) {
      const { rows: er } = await pool.query(
        `SELECT status FROM enrollments WHERE user_id=$1 AND course_id=$2`, [user.id, course.id]);
      owned = !!er[0] && er[0].status !== 'dropped';
      const { rows: or } = await pool.query(
        `SELECT 1 FROM course_orders WHERE user_id=$1 AND course_id=$2 AND status='paid'`,
        [user.id, course.id]);
      paid = !!or[0];
    }
    const unlocked = !!user && (levelOk || owned || paid);

    const { rows: ls } = await pool.query(
      `SELECT l.id, l.title, l.description, l.kind, l.duration, l.min_plan, l.sort_order,
              c.content_type, c.content_body, c.content_json, c.estimated_minutes
         FROM course_lessons l
         LEFT JOIN course_lesson_contents c ON c.lesson_id = l.id
        WHERE l.course_id=$1 AND l.is_published = TRUE AND l.publish_status = 'published' AND l.publish_status='published'
        ORDER BY l.sort_order ASC, l.id ASC`, [course.id]);

    // 进度
    const doneSet = {};
    if (user) {
      const { rows: lp } = await pool.query(
        `SELECT lesson_id, completed FROM lesson_progress WHERE user_id=$1`, [user.id]);
      for (const p of lp) doneSet[p.lesson_id] = p.completed;
    }

    const lessons = ls.map(l => {
      const base = {
        id: l.id, title: l.title, description: l.description, kind: l.kind,
        duration: l.duration, min_plan: l.min_plan, sort_order: l.sort_order,
        contentType: l.content_type || 'doc',
        hasContent: !!l.content_type && (!!l.content_body || !!(l.content_json && Object.keys(l.content_json).length)),
        estimatedMinutes: l.estimated_minutes || 0,
        completed: !!doneSet[l.id],
        locked: !unlocked,
      };
      if (unlocked) {
        base.body = l.content_body;
        base.data = l.content_json || {};
      }
      return base;
    });

    res.json({
      ok: true,
      loggedIn: !!user,
      unlocked,
      course: {
        id: course.id, slug: course.slug, title: course.title,
        min_plan: course.min_plan, price: course.price,
      },
      lessons,
    });
  } catch (e) { next(e); }
});

/**
 * POST /api/content/lesson/:lessonId/progress
 * 记录课时完成
 */
r.post('/lesson/:lessonId/progress', authRequired, async (req, res, next) => {
  try {
    const { completed = true } = req.body || {};
    const { rows: lrows } = await pool.query(
      `SELECT id, course_id FROM course_lessons WHERE id=$1 AND is_published=TRUE AND publish_status='published' AND publish_status='published' AND (publish_at IS NULL OR publish_at <= NOW())`,
      [req.params.lessonId]);
    const lesson = lrows[0];
    if (!lesson) return res.status(404).json({ error: '课时不存在' });

    const { rows: er } = await pool.query(
      `SELECT status FROM enrollments WHERE user_id=$1 AND course_id=$2 AND status='active'`,
      [req.user.sub, lesson.course_id]);
    if (!er[0]) return res.status(403).json({ error: '请先选择该课程' });

    await pool.query(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed, completed_at)
       VALUES ($1,$2,$3, CASE WHEN $3 THEN NOW() ELSE NULL END)
       ON CONFLICT (user_id, lesson_id)
       DO UPDATE SET completed=EXCLUDED.completed, completed_at=EXCLUDED.completed_at, updated_at=NOW()`,
      [req.user.sub, lesson.id, !!completed]);

    const { rows: cnt } = await pool.query(
      `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE lp.completed)::int AS done
         FROM course_lessons l
         LEFT JOIN lesson_progress lp ON lp.lesson_id=l.id AND lp.user_id=$2
        WHERE l.course_id=$1 AND l.is_published = TRUE AND l.publish_status = 'published' AND l.publish_status='published'`,
      [lesson.course_id, req.user.sub]);
    const total = cnt[0].total || 0;
    const done = cnt[0].done || 0;
    const progress = total ? Math.round((done / total) * 100) : 0;

    await pool.query(
      `UPDATE enrollments SET progress=$3, last_lesson_id=$4, updated_at=NOW()
        WHERE user_id=$1 AND course_id=$2`,
      [req.user.sub, lesson.course_id, progress, lesson.id]);

    res.json({ ok: true, progress, completed: done, total });
  } catch (e) { next(e); }
});

export default r;
