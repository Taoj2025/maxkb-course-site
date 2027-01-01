/**
 * 课程媒体路由（介绍视频 / 图集 / 课时插图）
 *
 * 需求（2027-01-01）：
 *   ① 每个课程要有具体内容，图文并茂
 *   ② 每个课程生成对应视频介绍
 *
 * 说明：服务器无视频生成能力，故「视频介绍」的实现方式是
 *   **视频位**：后台粘贴链接（B站/YouTube/腾讯/直链）→ 前台嵌入播放。
 *   未配置时前台显示引导（提示去后台配置），不空白。
 */

import { Router } from 'express';
import { pool } from '../db/pool.js';
import { authRequired } from '../middleware/auth.js';
import { adminRequired } from '../middleware/admin.js';
import { parseVideoUrl } from './content.js';

const r = Router();

// ══════════════════════════════════════════════════════════
// 1. 公开读取（前台用）
// ══════════════════════════════════════════════════════════

/**
 * GET /api/media/course/:slug
 * 某课程的媒体（介绍视频 + 图集）
 */
r.get('/course/:slug', async (req, res, next) => {
  try {
    const { rows: c } = await pool.query(
      `SELECT id FROM courses WHERE slug=$1 AND is_published=TRUE`, [req.params.slug]);
    if (!c[0]) return res.status(404).json({ error: '课程不存在' });

    const { rows } = await pool.query(
      `SELECT id, media_type, title, url, provider, embed_url, image_url, caption, duration, sort_order
         FROM course_media WHERE course_id=$1 ORDER BY media_type, sort_order, id`, [c[0].id]);

    const introVideo = rows.find(x => x.media_type === 'intro_video') || null;
    const gallery = rows.filter(x => x.media_type === 'gallery' || x.media_type === 'cover');
    const trailer = rows.find(x => x.media_type === 'trailer') || null;

    res.json({
      ok: true,
      introVideo: introVideo ? {
        title: introVideo.title,
        embedUrl: introVideo.embed_url,
        pageUrl: introVideo.page_url || introVideo.url,
        url: introVideo.url,
        provider: introVideo.provider,
        caption: introVideo.caption,
        duration: introVideo.duration,
      } : null,
      trailer: trailer ? {
        title: trailer.title, embedUrl: trailer.embed_url, url: trailer.url,
        provider: trailer.provider, caption: trailer.caption, duration: trailer.duration,
      } : null,
      gallery: gallery.map(x => ({
        id: x.id, imageUrl: x.image_url, caption: x.caption, title: x.title,
      })),
    });
  } catch (e) { next(e); }
});

/**
 * GET /api/media/lesson/:lessonId
 * 某课时的插图
 */
r.get('/lesson/:lessonId', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, image_url, caption, anchor, sort_order
         FROM course_lesson_media WHERE lesson_id=$1 ORDER BY sort_order, id`,
      [req.params.lessonId]);
    res.json({
      ok: true,
      items: rows.map(x => ({
        id: x.id, imageUrl: x.image_url, caption: x.caption, anchor: x.anchor,
      })),
    });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
// 2. 后台管理
// ══════════════════════════════════════════════════════════

const admin = Router();
admin.use(authRequired, adminRequired);

/**
 * GET /api/admin/media/course/:courseId
 */
admin.get('/course/:courseId', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, media_type, title, url, provider, embed_url, image_url, caption,
              duration, sort_order, is_primary
         FROM course_media WHERE course_id=$1
        ORDER BY media_type, sort_order, id`, [req.params.courseId]);
    res.json({ ok: true, items: rows });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/media/course/:courseId
 * 新增/更新媒体
 * body: { media_type, title, url, image_url, caption, duration, is_primary }
 *
 * ★ 若 media_type=intro_video 且给了 url，会自动解析为可嵌入地址。
 */
admin.post('/course/:courseId', async (req, res, next) => {
  try {
    const b = req.body || {};
    const type = b.media_type || 'intro_video';
    if (!['intro_video', 'cover', 'gallery', 'trailer'].includes(type)) {
      return res.status(400).json({ error: `不支持的媒体类型：${type}` });
    }

    const { rows: c } = await pool.query(`SELECT id FROM courses WHERE id=$1`, [req.params.courseId]);
    if (!c[0]) return res.status(404).json({ error: '课程不存在' });

    let provider = null, embedUrl = null;
    if ((type === 'intro_video' || type === 'trailer') && b.url) {
      const parsed = parseVideoUrl(b.url);
      if (!parsed) return res.status(400).json({ error: '视频链接无法解析' });
      provider = parsed.provider;
      embedUrl = parsed.embedUrl;
    }

    // is_primary 时先清掉同类型的其他 primary
    if (b.is_primary) {
      await pool.query(
        `UPDATE course_media SET is_primary=FALSE WHERE course_id=$1 AND media_type=$2`,
        [req.params.courseId, type]);
    }

    const { rows } = await pool.query(
      `INSERT INTO course_media
         (course_id, media_type, title, url, provider, embed_url, image_url,
          caption, duration, sort_order, is_primary)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [req.params.courseId, type, b.title || null, b.url || null, provider, embedUrl,
       b.image_url || null, b.caption || null, b.duration || null,
       Number(b.sort_order) || 0, !!b.is_primary]);

    res.json({ ok: true, media: rows[0] });
  } catch (e) { next(e); }
});

/**
 * PUT /api/admin/media/:id
 */
admin.put('/:id', async (req, res, next) => {
  try {
    const b = req.body || {};
    const { rows: cur } = await pool.query(`SELECT * FROM course_media WHERE id=$1`, [req.params.id]);
    if (!cur[0]) return res.status(404).json({ error: '媒体不存在' });
    const m = cur[0];

    let provider = m.provider, embedUrl = m.embed_url;
    if (b.url && b.url !== m.url && (m.media_type === 'intro_video' || m.media_type === 'trailer')) {
      const parsed = parseVideoUrl(b.url);
      if (!parsed) return res.status(400).json({ error: '视频链接无法解析' });
      provider = parsed.provider;
      embedUrl = parsed.embedUrl;
    }

    if (b.is_primary) {
      await pool.query(
        `UPDATE course_media SET is_primary=FALSE WHERE course_id=$1 AND media_type=$2`,
        [m.course_id, m.media_type]);
    }

    const { rows } = await pool.query(
      `UPDATE course_media SET
         title=$2, url=$3, provider=$4, embed_url=$5, image_url=$6,
         caption=$7, duration=$8, sort_order=$9, is_primary=$10, updated_at=NOW()
       WHERE id=$1 RETURNING *`,
      [m.id,
       b.title !== undefined ? b.title : m.title,
       b.url !== undefined ? b.url : m.url,
       provider, embedUrl,
       b.image_url !== undefined ? b.image_url : m.image_url,
       b.caption !== undefined ? b.caption : m.caption,
       b.duration !== undefined ? b.duration : m.duration,
       b.sort_order !== undefined ? Number(b.sort_order) : m.sort_order,
       b.is_primary !== undefined ? !!b.is_primary : m.is_primary]);

    res.json({ ok: true, media: rows[0] });
  } catch (e) { next(e); }
});

/**
 * DELETE /api/admin/media/:id
 */
admin.delete('/:id', async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      `DELETE FROM course_media WHERE id=$1`, [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: '媒体不存在' });
    res.json({ ok: true, deleted: true });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/media/parse-video
 * 预览视频解析结果
 */
admin.post('/parse-video', (req, res, next) => {
  try {
    const parsed = parseVideoUrl((req.body || {}).url);
    if (!parsed) return res.status(400).json({ error: '链接无法解析' });
    res.json({ ok: true, ...parsed });
  } catch (e) { next(e); }
});

// ---------- 课时插图 ----------

/**
 * POST /api/admin/media/lesson/:lessonId
 */
admin.post('/lesson/:lessonId', async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.image_url) return res.status(400).json({ error: '缺少 image_url' });
    const { rows } = await pool.query(
      `INSERT INTO course_lesson_media (lesson_id, image_url, caption, anchor, sort_order)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.params.lessonId, b.image_url, b.caption || null, b.anchor || null,
       Number(b.sort_order) || 0]);
    res.json({ ok: true, media: rows[0] });
  } catch (e) { next(e); }
});

/**
 * DELETE /api/admin/media/lesson-media/:id
 */
admin.delete('/lesson-media/:id', async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      `DELETE FROM course_lesson_media WHERE id=$1`, [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: '插图不存在' });
    res.json({ ok: true, deleted: true });
  } catch (e) { next(e); }
});

export { admin as adminMediaRouter };
export default r;
