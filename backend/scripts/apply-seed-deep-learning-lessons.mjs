import fs from 'fs';
import pg from 'pg';
const { Pool } = pg;

const env = Object.fromEntries(
  fs.readFileSync('/opt/maxkb-api/backend/.env', 'utf8').split('\n')
    .filter(l => l.trim() && !l.startsWith('#') && l.includes('='))
    .map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })
);

const pool = new Pool({
  host: env.PGHOST, port: Number(env.PGPORT) || 5432, user: env.PGUSER,
  password: env.PGPASSWORD, database: env.PGDATABASE,
  ssl: env.PGSSL === 'true' ? { rejectUnauthorized: false } : false,
});

const sql = fs.readFileSync('/opt/maxkb-api/backend/db/seed-deep-learning-lessons.sql', 'utf8');
try {
  await pool.query(sql);
  console.log('DEEP-LEARNING LESSONS SEED OK');
  const r = await pool.query(
    `SELECT c.slug, c.min_plan, c.price, c.lessons_count FROM courses c ORDER BY c.sort_order`);
  for (const x of r.rows) {
    console.log(` - ${x.slug}: min_plan=${x.min_plan} ¥${x.price} lessons=${x.lessons_count}`);
  }
  const l = await pool.query(
    `SELECT title, min_plan FROM course_lessons
      WHERE course_id = (SELECT id FROM courses WHERE slug='deep-learning-special')
      ORDER BY sort_order`);
  for (const x of l.rows) console.log(`    [${x.min_plan}] ${x.title}`);
} catch (e) {
  console.error('FAIL:', e.message);
  process.exit(1);
} finally {
  await pool.end();
}
