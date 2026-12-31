import fs from 'fs'; import pg from 'pg';
const { Pool } = pg;
const env = Object.fromEntries(fs.readFileSync('/opt/maxkb-api/backend/.env','utf8').split('\n')
  .filter(l=>l.trim()&&!l.startsWith('#')&&l.includes('=')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i).trim(),l.slice(i+1).trim()];}));
const pool = new Pool({host:env.PGHOST,port:+env.PGPORT,user:env.PGUSER,password:env.PGPASSWORD,database:env.PGDATABASE});
for (const [t,where] of [['chat_sessions',`visitor_id='e2e-test-001'`],['chat_messages',`session_id IN (SELECT id FROM chat_sessions WHERE visitor_id='e2e-test-001')`],['chat_memories',`visitor_id='e2e-test-001'`],['chat_leads',`visitor_id='e2e-test-001'`]]) {
  const r = await pool.query(`SELECT COUNT(*)::int c FROM ${t} WHERE ${where}`);
  console.log(`${t}: ${r.rows[0].c} 行`);
}
const fb = await pool.query(`SELECT COUNT(*)::int c FROM chat_messages WHERE is_fallback=true`);
console.log(`兜底稿总数(应为0): ${fb.rows[0].c}`);
const l = await pool.query(`SELECT name,company,intent,source,status FROM chat_leads WHERE visitor_id='e2e-test-001' ORDER BY created_at DESC LIMIT 1`);
console.log('最新留资:', JSON.stringify(l.rows[0]));
await pool.end();
