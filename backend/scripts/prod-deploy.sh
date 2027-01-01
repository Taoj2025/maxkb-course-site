#!/usr/bin/env bash
# MaxKB FDE 后端 · 生产部署脚本（服务器侧）
#
# 由 .github/workflows/deploy-backend.yml 通过 SSH 调用，也可手动执行：
#   bash backend/scripts/prod-deploy.sh
#
# 做的事：
#   1. 从 git 仓库同步 backend/ → /opt/maxkb-api/backend（保留 .env / node_modules）
#   2. 安装依赖
#   3. 执行幂等数据库迁移（建表 + 种子数据）
#   4. 重启 systemd 服务并做健康检查
#
# 设计要点：
#   - 应用目录在 nginx web root 之外，避免 .env / 源码被公网下载
#   - rsync --delete 会删掉服务器上的多余文件，但 .env 和 node_modules 被 exclude 保护
#   - 迁移脚本全部是幂等的（CREATE TABLE IF NOT EXISTS / ON CONFLICT DO NOTHING），
#     重复执行不会破坏现有数据

set -euo pipefail

REPO_DIR="${REPO_DIR:-/var/www/maxkb-course-site}"
APP_DIR="${APP_DIR:-/opt/maxkb-api}"
BACKEND_DIR="$APP_DIR/backend"
SERVICE="${SERVICE:-maxkb-api}"
HEALTH_URL="http://127.0.0.1:3001/api/health"
LOG_PREFIX="[maxkb-deploy]"

log() { echo "$LOG_PREFIX $*"; }

# ============ 0. 前置检查 ============
[ -d "$REPO_DIR/.git" ] || { log "❌ 仓库不存在: $REPO_DIR"; exit 1; }
command -v rsync  >/dev/null 2>&1 || { log "❌ rsync 未安装";  exit 1; }
command -v npm    >/dev/null 2>&1 || { log "❌ npm 未安装";    exit 1; }
command -v node   >/dev/null 2>&1 || { log "❌ node 未安装";   exit 1; }

log "开始部署 $(date '+%Y-%m-%d %H:%M:%S')"

# ============ 1. 拉取最新代码 ============
cd "$REPO_DIR"
git config --global --add safe.directory "$REPO_DIR" 2>/dev/null || true

# 和内容机器人、CI 同步脚本共用同一把锁：
# 三者都会在 /var/www/maxkb-course-site 里跑 git，同时操作会互相抢 index.lock
exec 9>/tmp/maxkb-publish.lock
flock -w 180 9 || { log "❌ 等待仓库锁超时，中止部署"; exit 1; }

log "拉取最新代码…"
git pull --ff-only origin main
log "当前 HEAD: $(git log -1 --oneline)"

# ============ 2. 同步 backend/ → 应用目录 ============
log "同步 backend/ → $BACKEND_DIR"
mkdir -p "$BACKEND_DIR"
rsync -a --delete \
      --exclude node_modules/ \
      --exclude .env \
      --exclude .pgdata/ \
      --exclude .logs/ \
      "$REPO_DIR/backend/" "$BACKEND_DIR/"

# 资源与文章目录用软链指回仓库，服务器上只有一份。
#
# 注意不能直接用 `ln -sfn`：目标路径已经是一个真实目录时，ln 会把软链
# 建到目录里面去（/opt/maxkb-api/articles/articles），原目录里的旧文件
# 还在 —— 后端读到的就是那份陈旧副本，文章列表和下载文件永远不更新。
# 所以先删再建。
link_repo_dir() {
  local name="$1"
  rm -rf "$APP_DIR/$name"
  ln -s "$REPO_DIR/$name" "$APP_DIR/$name"
  log "   软链 → $APP_DIR/$name  ⇒  $REPO_DIR/$name"
}
link_repo_dir articles
link_repo_dir downloads
link_repo_dir data
link_repo_dir articles.json

# .env 是本机配置，不随代码更新；缺失时用模板兜底
if [ ! -f "$BACKEND_DIR/.env" ]; then
  log "⚠️  $BACKEND_DIR/.env 不存在，用 .env.example 生成占位版本"
  cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
  log "   ⚠️ 必须手动填入 PGPASSWORD / JWT_SECRET / ADMIN_DEFAULT_PASSWORD 后重启"
fi
chown www-data:www-data "$BACKEND_DIR/.env"
chmod 600 "$BACKEND_DIR/.env"

# ============ 3. 安装依赖 ============
log "安装依赖…"
cd "$BACKEND_DIR"

# 3.1 npm 走国内镜像，node-gyp 编译 bcrypt 时也要能拿到 node 头文件。
#     服务器在境内，直连 nodejs.org 会一直挂着不返回（曾导致部署卡死 10 分钟超时）。
export npm_config_disturl="${npm_config_disturl:-https://npmmirror.com/mirrors/node}"
export npm_config_registry="${npm_config_registry:-https://mirrors.tencent.com/npm/}"
export npm_config_fetch_retries="${npm_config_fetch_retries:-3}"
export npm_config_fetch_timeout="${npm_config_fetch_timeout:-120000}"

# 3.2 用 npm install 而不是 npm ci。
#     npm ci 会先删掉整个 node_modules 再重装 → 每次部署都要重新编译 bcrypt 等
#     原生模块，而原生模块的编译/下载在境内极慢甚至挂死，失败后服务就是坏的。
#     npm install 会复用已装好的包（含已编译的 .node），只在缺包时才补。
#
#     --ignore-scripts：跳过所有 install 脚本（node-pre-gyp / node-gyp），
#     这是部署卡死的根因。本项目唯一的原生依赖是 bcrypt，由下面的
#     ensure_bcrypt() 显式处理，其余依赖（express / pg / helmet…）都是纯 JS。
npm install --omit=dev --no-audit --no-fund --prefer-offline --ignore-scripts

# 3.3 bcrypt 是唯一的原生依赖，必须确认它真的能加载，否则重启就会把 API 打挂。
#     装不上时直接拉官方预编译二进制兜底（napi-v3，linux-x64-glibc）。
ensure_bcrypt() {
  if node -e 'import("bcrypt").then(()=>process.exit(0)).catch(()=>process.exit(1))' 2>/dev/null; then
    return 0
  fi
  log "⚠️  bcrypt 原生模块加载失败，尝试安装官方预编译二进制…"
  local ver url tmp
  ver=$(node -e 'import("node:fs").then(fs=>console.log(JSON.parse(fs.readFileSync("./node_modules/bcrypt/package.json","utf8")).version)).catch(()=>process.exit(1))' 2>/dev/null || echo "")
  [ -n "$ver" ] || ver="5.1.1"
  url="https://github.com/kelektiv/node.bcrypt.js/releases/download/v${ver}/bcrypt_lib-v${ver}-napi-v3-linux-x64-glibc.tar.gz"
  tmp=$(mktemp -d)
  if curl -fsSL --max-time 120 -o "$tmp/bc.tar.gz" "$url" \
     && tar -xzf "$tmp/bc.tar.gz" -C "$tmp" \
     && mkdir -p node_modules/bcrypt/lib/binding/napi-v3 \
     && cp "$tmp"/napi-v3/bcrypt_lib.node node_modules/bcrypt/lib/binding/napi-v3/bcrypt_lib.node; then
    log "✅ bcrypt 预编译二进制已就位"
  else
    rm -rf "$tmp"
    log "❌ bcrypt 安装失败，中止部署（不重启服务，避免把线上 API 打挂）"
    return 1
  fi
  rm -rf "$tmp"
  node -e 'import("bcrypt").then(()=>process.exit(0)).catch(()=>process.exit(1))' 2>/dev/null || {
    log "❌ bcrypt 仍无法加载，中止部署"
    return 1
  }
  return 0
}

ensure_bcrypt || exit 1

# ============ 4. 数据库迁移（幂等）============
log "执行数据库迁移…"

env_get() { grep -m1 "^$1=" "$BACKEND_DIR/.env" | cut -d= -f2-; }

psql_count() {
  PGPASSWORD="$(env_get PGPASSWORD)" \
  psql -h "$(env_get PGHOST)" -p "$(env_get PGPORT)" -U "$(env_get PGUSER)" \
       -d "$(env_get PGDATABASE)" -tAc "$1" 2>/dev/null || echo ""
}

# 4.1 建表 —— 全部是 CREATE TABLE IF NOT EXISTS，重复执行无害。
#
# ⚠️ 2027-01-01 补：原来这里只跑了 3 个 schema 文件。商业化改造新增的 7 组
#    schema（市场 / 课时内容 / 发布管理 / 访问记录 / 密码 / 站点设置 / 课程媒体）
#    都不在自动部署链路上，只有独立的 apply-*.mjs 或手工执行才能建表。
#    后果：新机器部署、或数据库重建后，服务能起来但相关接口全部报
#    "relation does not exist" —— 而且是静默的（建表脚本压根没跑）。
npm run --silent db:schema
npm run --silent db:schema:chat
npm run --silent db:schema:courses
npm run --silent db:schema:marketplace
npm run --silent db:schema:lesson-content
npm run --silent db:schema:publish
npm run --silent db:schema:access-logs
npm run --silent db:schema:password
npm run --silent db:schema:site-settings
npm run --silent db:schema:course-media

# 4.2 种子数据
#
# db:seed / db:seed:courses 每次都跑：前者只 INSERT（管理员那行是
# ON CONFLICT DO NOTHING，不会覆盖密码），后者只更新派生的 lessons_count。
npm run --silent db:seed:courses
npm run --silent db:seed

# 下面这几个种子脚本里带 ON CONFLICT DO UPDATE / DELETE+INSERT —— 每次部署
# 都跑会覆盖管理员在后台改过的内容（定价、简介、课时正文、课时本身，
# 甚至会级联删掉学员的学习进度）。所以改成「数据缺失时才灌一次」：
# 首次部署铺数据，之后一律以后台为准。
#
# $1 = npm script   $2 = 说明   $3 = 判断「是否已就绪」的 SQL（行数 > 0 即已就绪）
seed_once() {
  local script="$1" label="$2" ready_sql="$3"
  local n
  n=$(psql_count "$ready_sql")
  if [ -z "$n" ] || [ "$n" = "0" ]; then
    log "  $label 尚未就绪，执行 $script…"
    npm run --silent "$script" || log "⚠️  $script 执行失败（不影响服务启动）"
  else
    log "  $label 已就绪（$n），跳过 $script"
  fi
}

seed_once "db:seed:marketplace" "课程市场定价与标签" \
  "select count(*) from course_tags"

seed_once "db:seed:course-media" "课程媒体（介绍视频/图集）" \
  "select count(*) from course_media"

seed_once "db:seed:deep-learning-lessons" "深度学习 9 章真实课时" \
  "select count(*) from course_lessons l join courses c on c.id = l.course_id
     where c.slug = 'deep-learning-special' and l.title like '第 %章%'"

seed_once "db:seed:lesson-content" "深度学习课时正文" \
  "select count(*) from course_lesson_contents cc
     join course_lessons l on l.id = cc.lesson_id
     join courses c on c.id = l.course_id
    where c.slug = 'deep-learning-special'"

seed_once "db:seed:lesson-content:all" "主课与场景包课时正文" \
  "select count(*) from course_lesson_contents cc
     join course_lessons l on l.id = cc.lesson_id
     join courses c on c.id = l.course_id
    where c.slug in ('maxkb-fde-basic', 'enterprise-scenarios')"

seed_once "db:seed:lesson-content:od" "目标检测课时正文" \
  "select count(*) from course_lesson_contents cc
     join course_lessons l on l.id = cc.lesson_id
     join courses c on c.id = l.course_id
    where c.slug = 'object-detection-special'"

seed_once "db:seed:workbuddy" "WorkBuddy 办公智能化课程" \
  "select count(*) from course_lessons l join courses c on c.id = l.course_id
    where c.slug = 'workbuddy-office'"

seed_once "db:seed:llm" "大语言模型专题课程" \
  "select count(*) from course_lessons l join courses c on c.id = l.course_id
    where c.slug = 'llm-fundamentals'"

seed_once "db:seed:openclaw" "OpenClaw 实战课程" \
  "select count(*) from course_lessons l join courses c on c.id = l.course_id
    where c.slug = 'openclaw-practice'"

seed_once "db:seed:ml" "机器学习专题课程" \
  "select count(*) from course_lessons l join courses c on c.id = l.course_id
    where c.slug = 'machine-learning'"

# 各门课时的「真实章名 + 配图 + 场景包正文」补齐
# 守卫条件：目标检测专题的 9 个课时标题还带占位（「检测器架构与论文精读」）就没补过
seed_once "db:seed:course-content-refs" "各课程章名与配图补齐" \
  "select count(*) from course_lessons l join courses c on c.id = l.course_id
    where c.slug = 'object-detection-special' and l.title like '%检测器通用架构%'"

# 文章表以 articles.json 为准做全量对齐 —— 内容机器人每天往清单里加文章，
# 不同步的话 /api/articles 会一直返回旧列表，首页资讯点进去全是 404。
log "同步文章清单到数据库…"
npm run --silent db:import-articles || log "⚠️  文章同步失败（不影响服务启动）"

# 管理员账号只做检查、不自动重置 —— 避免覆盖用户自己改过的密码。
# 需要重置时手动执行： cd /opt/maxkb-api/backend && npm run init:admin
ADMIN_ROWS=$(psql_count \
  "select count(*) from users where role='admin' and password_hash <> '__INIT_VIA_SCRIPT__'")
if [ "$ADMIN_ROWS" = "0" ] || [ -z "$ADMIN_ROWS" ]; then
  log "⚠️  管理员账号未初始化或仍是占位密码，请手动执行： npm run init:admin"
fi

# AI 热点表：只在空表时从静态 JSON 灌一次，避免每次部署都重写
AIHOT_ROWS=$(psql_count "select count(*) from aihot_items")
if [ "$AIHOT_ROWS" = "0" ]; then
  log "AI 热点表为空，从静态 JSON 导入…"
  npm run --silent db:import-aihot
fi

# 上传目录（管理员上传的课程资料）—— 必须在 web root 之外
mkdir -p "${UPLOAD_DIR:-/opt/maxkb-api/uploads}"
chown www-data:www-data "${UPLOAD_DIR:-/opt/maxkb-api/uploads}" 2>/dev/null || true
chmod 755 "${UPLOAD_DIR:-/opt/maxkb-api/uploads}" 2>/dev/null || true

# ============ 5. 重启服务 ============
log "重启 systemd 服务…"
systemctl restart "$SERVICE"

# ============ 5.5 定时发布 cron ============
# 课程发布管理支持「定时发布 / 定时下架」，执行器是 scripts/run-publish-schedule.mjs
# （直连数据库，不需要 admin token）。
#
# ⚠️ 2027-01-01 补：仓库里从来没有引用过这个脚本 —— 管理员在后台排了定时发布，
#    状态会一直卡在「定时中」等到有人手动点「立即执行」。
#    用 /etc/cron.d/ 落盘（幂等：先删同名文件再写）。
#
# 跑 www-data 而不是 root：.env 是 600 且属 www-data，root 也能读，
#    但用服务账号更贴近真实运行身份。
CRON_FILE="/etc/cron.d/maxkb-publish-schedule"
if [ -d /etc/cron.d ] && [ -w /etc/cron.d ]; then
  mkdir -p "$BACKEND_DIR/.logs"
  chown www-data:www-data "$BACKEND_DIR/.logs" 2>/dev/null || true
  cat > "$CRON_FILE" <<EOF
# MaxKB 课程定时发布执行器 · 由 prod-deploy.sh 自动维护，请勿手改
# 每 5 分钟扫一次到期的发布 / 下架任务
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
*/5 * * * * www-data cd $BACKEND_DIR && /usr/bin/node scripts/run-publish-schedule.mjs >> $BACKEND_DIR/.logs/publish-schedule.log 2>&1
EOF
  chmod 644 "$CRON_FILE"
  log "✅ 定时发布 cron 已就位：$CRON_FILE（每 5 分钟）"
else
  log "⚠️  /etc/cron.d 不可写，定时发布不会自动执行，请手动配置 cron"
fi

# ============ 6. 健康检查 ============
log "等待服务启动…"
for i in $(seq 1 15); do
  sleep 2
  if curl -fsS --max-time 5 "$HEALTH_URL" >/dev/null 2>&1; then
    log "✅ 部署成功 · 健康检查通过"
    curl -fsS "$HEALTH_URL"; echo
    systemctl --no-pager --lines=0 status "$SERVICE" | head -5
    exit 0
  fi
done

log "❌ 健康检查失败，服务日志："
journalctl -u "$SERVICE" --no-pager --lines=50
exit 1
