import fs from 'fs';
import pg from 'pg';
const { Pool } = pg;
const env = Object.fromEntries(
  fs.readFileSync('/opt/maxkb-api/backend/.env','utf8').split('\n')
    .filter(l=>l.trim() && !l.startsWith('#') && l.includes('='))
    .map(l=>{const i=l.indexOf('=');return [l.slice(0,i).trim(), l.slice(i+1).trim()];})
);
const pool = new Pool({ host: env.PGHOST, port: Number(env.PGPORT)||5432, user: env.PGUSER,
  password: env.PGPASSWORD, database: env.PGDATABASE });
try {
  await pool.query(fs.readFileSync('/opt/maxkb-api/backend/db/seed-courses.sql','utf8'));
  console.log('SEED OK');
  const c = await pool.query(`SELECT slug, title, min_plan, is_public, lessons_count FROM courses ORDER BY sort_order`);
  c.rows.forEach(x=>console.log(`  ${x.slug.padEnd(26)} ${x.title.padEnd(20)} min_plan=${x.min_plan.padEnd(9)} public=${x.is_public} lessons=${x.lessons_count}`));
  const l = await pool.query(`SELECT c.slug, COUNT(*)::int n FROM course_lessons l JOIN courses c ON c.id=l.course_id GROUP BY c.slug ORDER BY c.slug`);
  l.rows.forEach(x=>console.log(`  ${x.slug.padEnd(26)} 课时 ${x.n}`));
} catch(e){ console.error('FAIL:', e.message); process.exit(1); }
finally { await pool.end(); }
