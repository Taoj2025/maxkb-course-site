#!/usr/bin/env node
/**
 * 定时发布执行器
 *
 * 需求（2027-01-01）：课程支持定时发布 / 定时下架。
 *
 * 用法：
 *   node scripts/run-publish-schedule.mjs
 *   （建议加 crontab：每 5 分钟一次）
 *
 * 逻辑：把到期的 course_publish_schedule 执行掉
 *   publish   → publish_status='published', is_published=TRUE
 *   unpublish → publish_status='draft',     is_published=FALSE
 *
 * 直接操作数据库（不依赖 HTTP 层），因此 cron 不需要管理员 token。
 */

import fs from 'fs';
import pg from 'pg';

const env = Object.fromEntries(
  fs.readFileSync('/opt/maxkb-api/backend/.env', 'utf8').split('\n')
    .filter(l => l.trim() && !l.startsWith('#') && l.includes('='))
    .map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })
);

const pool = new pg.Pool({
  host: env.PGHOST, port: Number(env.PGPORT) || 5432, user: env.PGUSER,
  password: env.PGPASSWORD, database: env.PGDATABASE,
  ssl: env.PGSSL === 'true' ? { rejectUnauthorized: false } : false,
});

async function main() {
  const { rows: due } = await pool.query(
    `SELECT sc.id, sc.course_id, sc.action, c.title, c.slug
       FROM course_publish_schedule sc
       JOIN courses c ON c.id = sc.course_id
      WHERE sc.executed_at IS NULL AND sc.canceled_at IS NULL AND sc.run_at <= NOW()
      ORDER BY sc.run_at ASC`);

  if (!due.length) {
    console.log(`[publish-schedule] 无到期任务（检查于 ${new Date().toISOString()}）`);
    return;
  }

  let ok = 0, fail = 0;
  for (const d of due) {
    try {
      if (d.action === 'publish') {
        await pool.query(
          `UPDATE courses
              SET publish_status='published', is_published=TRUE,
                  published_at=COALESCE(published_at, NOW()),
                  publish_at=NULL, updated_at=NOW()
            WHERE id=$1`, [d.course_id]);
      } else {
        await pool.query(
          `UPDATE courses
              SET publish_status='draft', is_published=FALSE,
                  unpublish_at=NULL, updated_at=NOW()
            WHERE id=$1`, [d.course_id]);
      }
      await pool.query(
        `UPDATE course_publish_schedule SET executed_at=NOW() WHERE id=$1`, [d.id]);
      await pool.query(
        `INSERT INTO course_publish_log (course_id, action, from_status, to_status, detail, operator)
         VALUES ($1,$2,NULL,$3,$4,'cron')`,
        [d.course_id, `auto_${d.action}`,
         d.action === 'publish' ? 'published' : 'draft',
         JSON.stringify({ scheduled_id: d.id, title: d.title })]);
      console.log(`[publish-schedule] ✅ ${d.action} → 《${d.title}》`);
      ok++;
    } catch (e) {
      console.error(`[publish-schedule] ❌ ${d.action} 失败（${d.title}）:`, e.message);
      fail++;
    }
  }
  console.log(`[publish-schedule] 完成：成功 ${ok} · 失败 ${fail}`);
}

main()
  .catch(e => { console.error('[publish-schedule] 致命错误:', e.message); process.exit(1); })
  .finally(() => pool.end());
