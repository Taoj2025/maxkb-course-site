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
const sql = fs.readFileSync('/opt/maxkb-api/backend/db/schema-marketplace.sql','utf8');
try {
  await pool.query(sql);
  console.log('SCHEMA OK');
  const r = await pool.query(`SELECT table_name FROM information_schema.tables
    WHERE table_schema='public' AND table_name IN
    ('course_stats','course_orders','course_tags','course_reviews') ORDER BY 1`);
  console.log('tables:', r.rows.map(x=>x.table_name).join(', '));
  const s = await pool.query(`SELECT COUNT(*)::int AS n FROM course_stats`);
  console.log('course_stats rows:', s.rows[0].n);
} catch(e){ console.error('FAIL:', e.message); process.exit(1); }
finally { await pool.end(); }
