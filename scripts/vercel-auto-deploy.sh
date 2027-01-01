#!/usr/bin/env bash
# Vercel 备用线自愈部署（2027-01-02）
#
# 为什么需要它：
#   Hobby 的日部署配额（100 次/天，团队共用）会被内容机器人每 30 分钟一次的
#   自动部署打满 → 手动 `vercel --prod` 报 api-deployments-free-per-day。
#   配额重置后没人盯着，这条线就一直停在旧版本。
#
# 做法：每小时检查一次 —— 当前 HEAD 的 sha 有没有对应的 READY 部署？
#   · 有 → 只跑别名同步（别名不跟过去，线上还是老版本）
#   · 没有 → 跑一次 `vercel --prod`，成功后立刻指别名
#   部署失败（配额未重置 / 网络不通）→ 记日志，等下一轮。
#
# 幂等：同一 sha 只部署一次；每小时最多一轮，不会把配额吃光。
#
# 跑法（服务器）：
#   /var/www/maxkb-course-site/scripts/vercel-auto-deploy.sh
# 定时：
#   17 * * * * root /var/www/maxkb-course-site/scripts/vercel-auto-deploy.sh >> /var/log/maxkb-vercel-auto.log 2>&1

set -uo pipefail

REPO_DIR="${REPO_DIR:-/var/www/maxkb-course-site}"
LOCK_FILE=/tmp/maxkb-vercel-auto.lock
LOG_PREFIX="$(date '+%Y-%m-%d %H:%M:%S')"

log() { echo "[$LOG_PREFIX] $*"; }

# ── 单实例锁 ──
exec 9>"$LOCK_FILE"
flock -w 60 9 || { log "❌ 拿不到锁（上一轮还在跑），跳过"; exit 0; }

cd "$REPO_DIR" || { log "❌ 进不去 $REPO_DIR"; exit 1; }

HEAD_SHA="$(git rev-parse HEAD 2>/dev/null || echo unknown)"
SHORT_SHA="${HEAD_SHA:0:8}"
log "当前 HEAD: $SHORT_SHA"

# ── 服务器上的 Vercel 凭据 ──
TOKEN_FILE="$HOME/.local/share/com.vercel.cli/auth.json"
if [ ! -f "$TOKEN_FILE" ]; then
  log "❌ 没有 Vercel 凭据（$TOKEN_FILE），跳过"
  exit 1
fi

# ── 1) 查这个 sha 有没有 READY 的生产部署 ──
have_ready() {
  python3 - "$1" <<'PY'
import json, os, sys, urllib.request
sha = sys.argv[1]
tok = json.load(open(os.path.expanduser("~/.local/share/com.vercel.cli/auth.json")))["token"]
url = ("https://api.vercel.com/v6/deployments?projectId=prj_Hr5TVLT26KxTEbhz3GV91haeMju2"
       "&limit=20")
try:
    req = urllib.request.Request(url, headers={"Authorization": "Bearer " + tok})
    d = json.loads(urllib.request.urlopen(req, timeout=45).read())
except Exception as e:
    print("NETERR", repr(e)[:60]); sys.exit(2)
for x in d.get("deployments", []):
    if (x.get("meta") or {}).get("githubCommitSha", "").startswith(sha[:12]) \
       and x.get("state") == "READY":
        print("FOUND", x.get("id")); sys.exit(0)
print("NONE"); sys.exit(1)
PY
}

RESULT="$(have_ready "$HEAD_SHA")"
RC=$?
case "$RESULT" in
  FOUND*)
    log "✅ 这个 sha 已有 READY 部署（${RESULT#FOUND }），只同步别名"
    python3 scripts/vercel-alias-sync.py 2>&1 | tail -4
    exit 0;;
  NETERR*)
    log "⚠️ 连不上 api.vercel.com（$RESULT），下一轮再试"
    exit 0;;
esac

# ── 2) 没有 → 部署一次 ──
log "没有 READY 部署，跑一次 vercel --prod …"
OUT="$(timeout 420 vercel --prod --yes 2>&1 | tail -8)"
echo "$OUT" | sed 's/^/    /'
case "$OUT" in
  *"Production URL"*|*"deployed to"*)
    log "✅ 部署成功，指别名"
    sleep 15
    python3 scripts/vercel-alias-sync.py 2>&1 | tail -4
    ;;
  *"Resource is limited"*)
    log "⚠️ 日配额仍未重置，等下一轮"
    ;;
  *)
    log "⚠️ 部署未成功（详见上面输出），下一轮再试"
    ;;
esac
