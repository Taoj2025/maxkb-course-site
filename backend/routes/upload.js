/**
 * 管理员 · 资料上传
 *
 * 需求（2027-01-01）：后台「添加各种资料」—— 之前附件只能填外部链接，
 * 老师自己的讲义 / 源码包 / 配套 PDF 没法直接放上来。
 *
 * 设计取舍：
 *   · 不用 multipart，用 JSON + base64。
 *     理由：不引入新依赖（multer 需要现场 npm install，
 *     部署脚本用的是 --ignore-scripts，装依赖失败会整次部署中止）；
 *     base64 的代价是体积 +33%，但课程资料本来就是几 MB 级，可接受。
 *   · 文件存 **web root 之外**（默认 /opt/maxkb-api/uploads）。
 *     站内 downloads/ 目录走付费墙白名单（只放行指定文件，其余 404），
 *     把上传文件放那里会直接被 nginx 挡掉；放 web root 里的其它目录
 *     又会变成无鉴权公开下载 —— 课程资料正是要挡住的东西。
 *     所以走接口下载：需要登录（authRequired），且不经过付费墙白名单。
 *   · 后缀白名单 + 大小上限 + 服务端改名（不沿用用户提供的文件名）。
 */

import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { authRequired } from '../middleware/auth.js';
import { adminRequired } from '../middleware/admin.js';

const r = Router();

const UPLOAD_DIR = process.env.UPLOAD_DIR || '/opt/maxkb-api/uploads';
const MAX_SIZE = 12 * 1024 * 1024;          // 12 MB
const ALLOWED_EXT = new Set([
  '.pdf', '.ppt', '.pptx', '.doc', '.docx', '.xls', '.xlsx',
  '.zip', '.md', '.txt', '.csv', '.json', '.py', '.html',
  '.png', '.jpg', '.jpeg', '.gif', '.svg', '.mp4',
]);

const MIME = {
  '.pdf': 'application/pdf', '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.zip': 'application/zip', '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
  '.json': 'application/json', '.py': 'text/x-python; charset=utf-8',
  '.html': 'text/html; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.mp4': 'video/mp4',
};

// ---------- 上传（仅管理员） ----------
r.post('/upload', authRequired, adminRequired, async (req, res, next) => {
  try {
    const { name, data } = req.body || {};
    if (!name || !data) {
      return res.status(400).json({ error: '缺少文件名或文件内容' });
    }

    // base64 可能是 data:URL 前缀，也可能不是
    let raw = String(data);
    const comma = raw.indexOf(',');
    if (raw.startsWith('data:') && comma > 0) raw = raw.slice(comma + 1);
    if (!/^[A-Za-z0-9+/=\s]+$/.test(raw)) {
      return res.status(400).json({ error: '文件内容不是合法的 base64' });
    }

    const buf = Buffer.from(raw, 'base64');
    if (!buf.length) return res.status(400).json({ error: '文件内容为空' });
    if (buf.length > MAX_SIZE) {
      return res.status(413).json({
        error: `文件超过 ${Math.round(MAX_SIZE / 1024 / 1024)} MB 上限`,
      });
    }

    // 后缀白名单
    const orig = path.basename(String(name)).slice(0, 120);
    const ext = path.extname(orig).toLowerCase();
    if (!ALLOWED_EXT.has(ext)) {
      return res.status(400).json({
        error: `不支持的文件类型 ${ext || '(无后缀)'}，可用：${[...ALLOWED_EXT].join(' ')}`,
      });
    }

    // 服务端改名：不用用户提供的文件名（防目录穿越 / 覆盖 / 特殊字符）
    const stored = `${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const dest = path.join(UPLOAD_DIR, stored);
    fs.writeFileSync(dest, buf);
    fs.chmodSync(dest, 0o644);          // nginx / 应用都要能读

    res.json({
      ok: true,
      name: orig,
      url: `/api/upload/file/${stored}`,
      size: buf.length,
      stored,
    });
  } catch (e) { next(e); }
});

// ---------- 下载（需登录） ----------
r.get('/file/:name', authRequired, async (req, res, next) => {
  try {
    // 服务端只用白名单字符拼路径，杜绝穿越
    const name = String(req.params.name || '');
    if (!/^[A-Za-z0-9_.-]+$/.test(name)) {
      return res.status(400).json({ error: '非法的文件名' });
    }
    const dest = path.join(UPLOAD_DIR, name);
    if (!fs.existsSync(dest)) {
      return res.status(404).json({ error: '文件不存在' });
    }
    const ext = path.extname(name).toLowerCase();
    const stat = fs.statSync(dest);
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    res.setHeader('Content-Length', stat.size);
    // 图片 / PDF 内联预览，其余作为附件下载
    const inline = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.pdf', '.mp4'].includes(ext);
    res.setHeader('Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename="${encodeURIComponent(name)}"`);
    fs.createReadStream(dest).pipe(res);
  } catch (e) { next(e); }
});

export default r;
