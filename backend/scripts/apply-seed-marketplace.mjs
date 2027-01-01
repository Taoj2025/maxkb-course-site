import fs from 'fs';
import pg from 'pg';
const { Pool } = pg;
const env = Object.fromEntries(
  fs.readFileSync('/opt/maxkb-api/backend/.env','utf8').split('\n')
    .filter(l=>l.trim() && !l.startsWith('#') && l.includes('='))
    .map(l=>{const i=l.indexOf('=');return [l.slice(0,i).trim(), l.slice(i+1).trim()];})
);
const pool = new Pool({
  host: env.PGHOST, port: Number(env.PGPORT)||5432, user: env.PGUSER,
  password: env.PGPASSWORD, database: env.PGDATABASE,
  ssl: env.PGSSL==='true'?{rejectUnauthorized:false}:false,
});
const sql = fs.readFileSync('/opt/maxkb-api/backend/db/seed-marketplace.sql','utf8');
try {
  await pool.query(sql);
  console.log('SEED OK');
  const r = await pool.query(`SELECT slug, title, price, min_plan, cover_url FROM courses ORDER BY sort_order`);
  for (const c of r.rows) console.log(` - ${c.slug} | ¥${c.price} | ${c.min_plan} | ${c.cover_url}`);
  const t = await pool.query(`SELECT COUNT(*)::int AS n FROM course_tags`);
  console.log('tags:', t.rows[0].n);
  const s = await pool.query(`SELECT course_id, views, sales FROM course_stats ORDER BY sales DESC`);
  for (const x of s.rows) console.log(` - views=${x.views} sales=${x.sales}`);
} catch(e){ console.error('FAIL:', e.message); process.exit(1); }
finally { await pool.end(); }
