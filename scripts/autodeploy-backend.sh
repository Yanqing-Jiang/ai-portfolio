#!/bin/bash
# autodeploy-backend.sh — polls origin/main and rebuilds the backend Docker
# container when backend-relevant paths change. Invoked every 60s by the
# LaunchAgent at ~/Library/LaunchAgents/com.portfolio.autodeploy.plist.
#
# Design notes:
#   - Frontend auto-deploys via GitHub Actions → Cloudflare Pages. The
#     backend lives on this Mac Mini behind CF Tunnel, so we close the gap
#     with a polling daemon rather than a self-hosted GH Actions runner —
#     fewer moving parts, no runner registration tokens, no public ports.
#   - Lock dir prevents two ticks overlapping if a rebuild runs long.
#   - We only rebuild when files under backend/ or docker-compose.yml shift;
#     frontend-only pushes still fast-forward the working tree but skip
#     the (slow, demo-disrupting) docker rebuild.
#   - Build failures leave the previous container running (docker compose
#     --build keeps the live container if the new image fails to build).
#     We log loudly; no auto-rollback per matched-frontend-posture decision.
#
#   - Remote mode deploys an export of origin/main (git archive), never the
#     working tree, so uncommitted or untracked files in the checkout (e.g.
#     backend/.env.production.bak*) are never shipped, and a checkout parked
#     on another branch is never merged into. The checkout itself is only
#     fast-forwarded when it is on main with no tracked modifications.
#
# Disable: launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/com.portfolio.autodeploy.plist
# Logs:    /Users/yj/scripts/portfolio-autodeploy.log

set -uo pipefail

REPO_DIR="/Users/yj/ai-portfolio"
LOG_FILE="/Users/yj/scripts/portfolio-autodeploy.log"
LOCK_DIR="/tmp/portfolio-autodeploy.lock"
STATE_FILE="/Users/yj/.local/state/portfolio-autodeploy-backend.sha"
HEALTH_URL="https://portfolio-api.yanqing.app/health"
WATCH_PATHS=("backend/" "public/" ".claude/skills/" "docker-compose.yml")

# Set PORTFOLIO_REMOTE_HOST to place the backend on Omarchy.  The remaining
# values deliberately have no defaults: an incomplete remote configuration
# must never silently fall back to rebuilding this Mac's containers.
REMOTE_HOST="${PORTFOLIO_REMOTE_HOST:-}"
REMOTE_SSH_KEY="${PORTFOLIO_SSH_KEY:-}"
REMOTE_DIR="${PORTFOLIO_REMOTE_DIR:-}"
REMOTE_MODE=false
if [ -n "$REMOTE_HOST" ]; then
  REMOTE_MODE=true
  if [ -z "$REMOTE_SSH_KEY" ] || [ -z "$REMOTE_DIR" ]; then
    echo "PORTFOLIO_REMOTE_HOST requires PORTFOLIO_SSH_KEY and PORTFOLIO_REMOTE_DIR" >&2
    exit 2
  fi
  if [ ! -f "$REMOTE_SSH_KEY" ]; then
    echo "Omarchy SSH key not found: $REMOTE_SSH_KEY" >&2
    exit 2
  fi
fi

# LaunchAgent runs with a minimal PATH; docker/git/curl all live in places
# that aren't on the default agent PATH.
export PATH="/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:$PATH"
export GIT_TERMINAL_PROMPT=0

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" >> "$LOG_FILE"
}

remote_run() {
  # Commands passed here are fixed script commands.  Keep the directory quoted
  # so deployments also work if the remote checkout is moved beneath a path
  # containing spaces.
  ssh -i "$REMOTE_SSH_KEY" -o BatchMode=yes -o ConnectTimeout=15 \
    "$REMOTE_HOST" "cd $(printf '%q' "$REMOTE_DIR") && $1"
}

# Populated by export_revision: a clean tree of the revision being deployed.
EXPORT_DIR=""

export_revision() {  # $1 = commit
  EXPORT_DIR=$(mktemp -d /tmp/portfolio-autodeploy-export.XXXXXX) || return 1
  if ! git -C "$REPO_DIR" archive --format=tar "$1" backend public .claude/skills \
      | tar -x -C "$EXPORT_DIR"; then
    log "FATAL: git archive of ${1:0:7} failed"
    return 1
  fi
}

cleanup() {
  [ -n "$EXPORT_DIR" ] && rm -rf "$EXPORT_DIR"
  rmdir "$LOCK_DIR" 2>/dev/null || true
}

sync_remote_backend() {
  local src="$EXPORT_DIR"
  log "syncing backend source, public assets, and skills to $REMOTE_HOST"
  if ! remote_run "mkdir -p backend public .claude/skills" >>"$LOG_FILE" 2>&1; then
    log "FATAL: cannot prepare remote project directory"
    return 1
  fi

  # Do not transfer production env files, local virtual environments, or caches.
  # No --delete is intentional: the remote checkout owns its compose file and
  # deployed-only files, while public/ and skills may contain local additions.
  if ! rsync -az \
    --exclude='.env' --exclude='.env.*' \
    --exclude='__pycache__/' --exclude='*.py[cod]' \
    --exclude='.pytest_cache/' --exclude='.mypy_cache/' --exclude='.ruff_cache/' \
    --exclude='.venv/' --exclude='venv/' \
    -e "$(printf 'ssh -i %q -o BatchMode=yes -o ConnectTimeout=15' "$REMOTE_SSH_KEY")" \
    "$src/backend/" "$REMOTE_HOST:$(printf '%q' "$REMOTE_DIR/backend/")" >>"$LOG_FILE" 2>&1; then
    log "FATAL: backend rsync failed"
    return 1
  fi
  if ! rsync -az \
    -e "$(printf 'ssh -i %q -o BatchMode=yes -o ConnectTimeout=15' "$REMOTE_SSH_KEY")" \
    "$src/public/" "$REMOTE_HOST:$(printf '%q' "$REMOTE_DIR/public/")" >>"$LOG_FILE" 2>&1; then
    log "FATAL: public asset rsync failed"
    return 1
  fi
  if ! rsync -az \
    -e "$(printf 'ssh -i %q -o BatchMode=yes -o ConnectTimeout=15' "$REMOTE_SSH_KEY")" \
    "$src/.claude/skills/" "$REMOTE_HOST:$(printf '%q' "$REMOTE_DIR/.claude/skills/")" >>"$LOG_FILE" 2>&1; then
    log "FATAL: skill rsync failed"
    return 1
  fi
}

compose_run() {
  if [ "$REMOTE_MODE" = true ]; then
    remote_run "docker compose $1"
  else
    ( cd "$REPO_DIR" && docker compose $1 )
  fi
}

run_migration() {  # $1 = migration filename
  local migration_path="/workspace/migrations/$1"
  if [ "$REMOTE_MODE" = true ]; then
    remote_run "docker compose run --rm --no-deps -T -v $(printf '%q' "$REMOTE_DIR/backend:/workspace:ro") backend python /workspace/scripts/apply_migration.py $(printf '%q' "$migration_path")"
  else
    ( cd "$REPO_DIR" && docker compose run --rm --no-deps -T \
      -v "$REPO_DIR/backend:/workspace:ro" \
      backend python /workspace/scripts/apply_migration.py "$migration_path" )
  fi
}

backend_healthy() {
  if [ "$REMOTE_MODE" = true ]; then
    remote_run "docker compose exec -T backend curl -fsS http://localhost:8000/health" >/dev/null 2>&1 \
      && curl -fsS --max-time 10 "http://127.0.0.1:18100/health" >/dev/null 2>&1
  else
    curl -fsS --max-time 10 "$HEALTH_URL" >/dev/null 2>&1
  fi
}

# Single-flight: atomic mkdir is the cheapest portable lock on macOS (no flock).
if ! mkdir "$LOCK_DIR" 2>/dev/null; then
  exit 0
fi
trap cleanup EXIT

# Rotate log if >5MB so the daemon doesn't fill the disk over months.
if [ -f "$LOG_FILE" ] && [ "$(stat -f%z "$LOG_FILE" 2>/dev/null || echo 0)" -gt 5242880 ]; then
  tail -n 2000 "$LOG_FILE" > "${LOG_FILE}.tmp" && mv "${LOG_FILE}.tmp" "$LOG_FILE"
fi

mkdir -p "$(dirname "$LOG_FILE")"

cd "$REPO_DIR" || { log "FATAL: cd $REPO_DIR failed"; exit 1; }

# Track the revision whose backend deployment actually completed. Git HEAD is
# only the checked-out source revision: a migration/build may fail after the
# pull, so using HEAD as the baseline would suppress every later retry.
mkdir -p "$(dirname "$STATE_FILE")"
LOCAL=$(git rev-parse HEAD)
if [ ! -s "$STATE_FILE" ]; then
  # Seed one revision behind so the first run of this stateful script also
  # retries a commit that an older script may already have pulled before its
  # migration failed. One conservative extra rebuild is safer than silently
  # treating an un-deployed checkout as deployed.
  git rev-parse HEAD^ > "$STATE_FILE" 2>/dev/null || printf '%s\n' "$LOCAL" > "$STATE_FILE"
fi
DEPLOYED=$(cat "$STATE_FILE")
if ! git cat-file -e "${DEPLOYED}^{commit}" 2>/dev/null; then
  log "WARNING: invalid deployment state; resetting baseline to ${LOCAL:0:7}"
  DEPLOYED="$LOCAL"
  printf '%s\n' "$DEPLOYED" > "$STATE_FILE"
fi

if ! git fetch origin main --quiet 2>>"$LOG_FILE"; then
  log "git fetch failed (network blip?); will retry next tick"
  exit 0
fi

REMOTE=$(git rev-parse origin/main)

if [ "$DEPLOYED" = "$REMOTE" ]; then
  # No drift — silent exit so the log doesn't churn once per minute.
  exit 0
fi

log "drift: deployed=${DEPLOYED:0:7}, HEAD=${LOCAL:0:7} → origin/main=${REMOTE:0:7}"

# Detect whether backend-relevant paths moved. Path-based filter keeps
# frontend-only pushes from triggering a 60-90s docker rebuild that
# nobody asked for.
CHANGED_FILES=$(git diff --name-only "$DEPLOYED" "$REMOTE")
NEEDS_REBUILD=false
for path in "${WATCH_PATHS[@]}"; do
  if echo "$CHANGED_FILES" | grep -q "^${path}"; then
    NEEDS_REBUILD=true
    log "  → ${path} touched"
  fi
done

# Keep the checkout current when that is safe. In remote mode the deployment
# comes from the origin/main export, so a skipped fast-forward only means the
# local checkout lags; it never blocks or contaminates the deploy.
BRANCH=$(git symbolic-ref --quiet --short HEAD 2>/dev/null || echo "")
if [ "$LOCAL" != "$REMOTE" ]; then
  if [ "$BRANCH" = "main" ] && git diff --quiet HEAD -- 2>/dev/null; then
    if ! git merge --ff-only origin/main >>"$LOG_FILE" 2>&1; then
      log "WARNING: checkout could not fast-forward to ${REMOTE:0:7}"
      [ "$REMOTE_MODE" = true ] || { log "FATAL: local mode needs a fast-forwarded checkout"; exit 1; }
    fi
  else
    log "checkout is on '${BRANCH:-detached}' or has tracked edits; leaving it untouched"
    [ "$REMOTE_MODE" = true ] || { log "FATAL: local mode builds the checkout; refusing to deploy"; exit 1; }
  fi
fi

if [ "$NEEDS_REBUILD" = "false" ]; then
  printf '%s\n' "$REMOTE" > "${STATE_FILE}.tmp" && mv "${STATE_FILE}.tmp" "$STATE_FILE"
  log "pulled ${REMOTE:0:7} — no backend changes, no rebuild needed"
  exit 0
fi

# The remote Compose project builds backend/ and mounts public/ plus
# .claude/skills from its own checkout. Sync before migrations so their SQL
# and migration runner are the revision being deployed.
if [ "$REMOTE_MODE" = true ]; then
  export_revision "$REMOTE" || exit 1
  sync_remote_backend || exit 1
fi

# Database changes must land before code that requires them. Run only the SQL
# migrations introduced/changed by this fast-forward, using the existing
# backend image for its asyncpg dependency and production env. Any failure is a
# hard gate: the live container stays untouched and the next poll retries.
MIGRATIONS=$(echo "$CHANGED_FILES" | grep '^backend/migrations/[^/]*\.sql$' | sort || true)
if [ -n "$MIGRATIONS" ]; then
  while IFS= read -r migration; do
    migration_name=$(basename "$migration")
    log "applying migration ${migration_name} before backend restart..."
    # Detach the container command from the loop's stdin; otherwise it can
    # consume the remaining migration filenames and silently skip them.
    if ! run_migration "$migration_name" </dev/null >>"$LOG_FILE" 2>&1; then
      log "FATAL: migration ${migration_name} failed; backend deployment blocked"
      exit 1
    fi
    log "migration ${migration_name} applied"
  done <<< "$MIGRATIONS"
fi

if [ "$REMOTE_MODE" = true ]; then
  log "rebuilding backend container on $REMOTE_HOST..."
else
  log "rebuilding backend container..."
fi
START=$(date +%s)

if ! compose_run "up -d --build backend" >>"$LOG_FILE" 2>&1; then
  log "FATAL: docker compose --build failed (see log above); previous container still serving"
  exit 1
fi

ELAPSED=$(( $(date +%s) - START ))
log "rebuild + restart complete in ${ELAPSED}s"

# Give gunicorn workers a moment to bind, then require health before advancing
# the deployed-SHA marker. A failed probe leaves the old marker intact so the
# daemon retries this revision on its next poll.
sleep 5
HEALTHY=false
for attempt in 1 2 3 4 5 6; do
  if backend_healthy; then
    HEALTHY=true
    break
  fi
  log "health check attempt ${attempt}/6 failed; retrying in 5s"
  sleep 5
done

if [[ "$HEALTHY" != "true" ]]; then
  log "FATAL: health check failed at $HEALTH_URL; deployment marker not advanced"
  exit 1
fi
log "health check OK: $HEALTH_URL"

log "deploy of ${REMOTE:0:7} complete"
printf '%s\n' "$REMOTE" > "${STATE_FILE}.tmp" && mv "${STATE_FILE}.tmp" "$STATE_FILE"
