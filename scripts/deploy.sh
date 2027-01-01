#!/usr/bin/env bash
# ==============================================================================
# KadCoda Platform — Controlled Single-Node Production Release Script
# ==============================================================================
# NOTE: Recreating containers on a single VPS with Docker Compose introduces a
# brief restart window while backend/frontend containers cycle. This script is
# NOT zero-downtime; plan releases accordingly and verify rollback readiness.
# ==============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/kadcoda}"
TARGET_SHA="${1:-${DEPLOY_SHA:-}}"
MAX_RETRIES=30
SLEEP_SECONDS=2

usage() {
  echo "Usage: $0 <40-char-commit-sha>" >&2
  echo "   or: DEPLOY_SHA=<40-char-commit-sha> $0" >&2
}

if [[ -z "$TARGET_SHA" || ! "$TARGET_SHA" =~ ^[0-9a-fA-F]{40}$ ]]; then
  echo "[ERROR] A valid 40-character hexadecimal commit SHA is required." >&2
  usage
  exit 1
fi

echo "========================================================"
echo "[KadCoda Release] Starting controlled release at $(date -u +"%Y-%m-%dT%H:%M:%SZ")"
echo "[KadCoda Release] Target SHA: ${TARGET_SHA}"
echo "========================================================"

if [ -d "$APP_DIR" ]; then
  cd "$APP_DIR"
else
  echo "[KadCoda Release] Using current working directory: $(pwd)"
fi

if [ ! -f ".env" ] || [ ! -r ".env" ]; then
  echo "[ERROR] Production .env file is missing or unreadable in $(pwd). Aborting release." >&2
  exit 1
fi

# Resolve SERVER_PORT without sourcing arbitrary shell code from .env
if [ -z "${SERVER_PORT:-}" ]; then
  ENV_PORT="$(grep -E '^SERVER_PORT=' .env | tail -n 1 | cut -d '=' -f 2- | tr -d "[:space:]\"'")" || true
  SERVER_PORT="${ENV_PORT:-8080}"
fi
READY_URL="${READY_URL:-http://127.0.0.1:${SERVER_PORT}/readyz}"
FRONTEND_URL="${FRONTEND_URL:-http://127.0.0.1:80/}"

# Refuse to overwrite unexpected tracked local edits (untracked .env/.last_deployed_sha are unaffected)
if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "[ERROR] Tracked files have uncommitted local modifications in $(pwd). Aborting release." >&2
  git status --short
  exit 1
fi

CURRENT_SHA="$(git rev-parse HEAD 2>/dev/null || true)"
PREVIOUS_SHA=""
if [[ "$CURRENT_SHA" =~ ^[0-9a-fA-F]{40}$ && "$CURRENT_SHA" != "$TARGET_SHA" ]]; then
  PREVIOUS_SHA="$CURRENT_SHA"
elif [ -f ".last_deployed_sha" ]; then
  PREVIOUS_SHA="$(tr -d '[:space:]' < .last_deployed_sha || true)"
fi

echo "[1/6] Fetching origin and verifying commit ${TARGET_SHA}..."
git fetch --prune origin
if ! git cat-file -e "${TARGET_SHA}^{commit}" 2>/dev/null; then
  echo "[ERROR] Commit ${TARGET_SHA} was not found in repository history after fetch." >&2
  exit 1
fi

echo "[2/6] Recording rollback metadata and tagging previous images (best-effort)..."
if [[ -n "$PREVIOUS_SHA" && "$PREVIOUS_SHA" != "$TARGET_SHA" ]]; then
  printf '%s\n' "$PREVIOUS_SHA" > .last_deployed_sha
  echo "  -> Recorded previous SHA in .last_deployed_sha: ${PREVIOUS_SHA}"
fi

tag_previous_image() {
  local container_name="$1"
  local target_tag="$2"
  local image_id=""
  image_id="$(docker inspect --format='{{.Image}}' "$container_name" 2>/dev/null || true)"
  if [ -n "$image_id" ]; then
    if docker tag "$image_id" "$target_tag" 2>/dev/null; then
      echo "  -> Tagged previous ${container_name} image as ${target_tag}"
    fi
  fi
}

tag_previous_image "kadcoda_backend" "kadcoda-backend:previous"
tag_previous_image "kadcoda_frontend" "kadcoda-frontend:previous"

echo "[3/6] Checking out pinned commit ${TARGET_SHA} (detached HEAD)..."
git checkout --detach --force "$TARGET_SHA"

echo "[4/6] Building and recreating Docker Compose services..."
docker compose up -d --build --remove-orphans

echo "[5/6] Polling backend readiness probe (${READY_URL})..."
check_http_ok() {
  local url="$1"
  if command -v curl >/dev/null 2>&1; then
    curl --silent --fail --max-time 5 "$url" >/dev/null
  else
    wget -qO- -T 5 "$url" >/dev/null
  fi
}

attempt=1
until check_http_ok "$READY_URL"; do
  if [ "$attempt" -ge "$MAX_RETRIES" ]; then
    echo "[ERROR] Backend readiness check (${READY_URL}) failed after ${MAX_RETRIES} attempts!" >&2
    docker compose ps
    docker compose logs --tail=80 backend frontend
    if [ -n "$PREVIOUS_SHA" ]; then
      echo "[ROLLBACK] To restore the previous release, run:" >&2
      echo "  ./scripts/deploy.sh ${PREVIOUS_SHA}" >&2
    fi
    exit 1
  fi
  echo "  -> Waiting for backend readiness (attempt ${attempt}/${MAX_RETRIES})..."
  attempt=$((attempt + 1))
  sleep "$SLEEP_SECONDS"
done

echo "[6/6] Verifying frontend HTTP response (${FRONTEND_URL}) and pruning stale images..."
frontend_status=""
if command -v curl >/dev/null 2>&1; then
  frontend_status="$(curl --silent --output /dev/null --write-out '%{http_code}' --max-time 5 "$FRONTEND_URL" || true)"
  if [[ ! "$frontend_status" =~ ^[1-4][0-9]{2}$ ]]; then
    echo "[ERROR] Frontend HTTP check returned unexpected status '${frontend_status:-none}' for ${FRONTEND_URL}!" >&2
    docker compose ps
    docker compose logs --tail=80 backend frontend
    if [ -n "$PREVIOUS_SHA" ]; then
      echo "[ROLLBACK] To restore the previous release, run:" >&2
      echo "  ./scripts/deploy.sh ${PREVIOUS_SHA}" >&2
    fi
    exit 1
  fi
  echo "  -> Frontend responded with HTTP ${frontend_status}"
else
  if ! wget --spider -q -T 5 "$FRONTEND_URL"; then
    echo "[ERROR] Frontend HTTP check failed for ${FRONTEND_URL}!" >&2
    docker compose ps
    docker compose logs --tail=80 backend frontend
    exit 1
  fi
  echo "  -> Frontend responded successfully"
fi

# Preserve recently tagged :previous images for rapid rollback; prune only dangling images older than 24h
docker image prune -f --filter "until=24h"
docker ps --filter "name=kadcoda_"

echo "========================================================"
echo "[KadCoda Release] Release ${TARGET_SHA} completed successfully!"
if [ -n "$PREVIOUS_SHA" ]; then
  echo "[KadCoda Release] Previous SHA preserved for rollback: ${PREVIOUS_SHA}"
fi
echo "========================================================"
