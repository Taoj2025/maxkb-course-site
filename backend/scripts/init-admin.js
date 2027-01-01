import 'dotenv/config';
import bcrypt from 'bcrypt';
import { pool } from '../db/pool.js';

const email = (process.env.ADMIN_EMAIL || '2949465671@qq.com').toLowerCase();

// ⚠️ 2027-01-01 修：原来这里有个硬编码兜底口令（已轮换，此处不重述），
//    而且同一口令还印在 admin-login.html 上（公网可下载），
//    等于把后台管理权限公开了。现在没有环境变量就直接拒绝执行 ——
//    宁可建不了管理员，也不能用默认口令建。
const password = process.env.ADMIN_DEFAULT_PASSWORD;
if (!password) {
  console.error('❌ 未设置 ADMIN_DEFAULT_PASSWORD，拒绝用默认口令创建管理员。');
  console.error('   用法：ADMIN_DEFAULT_PASSWORD=\'<强口令>\' npm run init:admin');
  process.exit(1);
}
if (password.length < 12) {
  console.error(`❌ ADMIN_DEFAULT_PASSWORD 只有 ${password.length} 位，太短（至少 12 位）。`);
  process.exit(1);
}

const hash = await bcrypt.hash(password, 10);

await pool.query(
  `INSERT INTO users (email, password_hash, role, plan_id)
   VALUES ($1, $2, 'admin', 'flagship')
   ON CONFLICT (email) DO UPDATE
     SET password_hash = EXCLUDED.password_hash,
         role          = 'admin',
         plan_id       = 'flagship'`,
  [email, hash]
);

console.log(`✅ admin ${email} 初始化完成`);
console.log('   ⚠️ 请登录后立即在用户中心修改密码！');

process.exit(0);
