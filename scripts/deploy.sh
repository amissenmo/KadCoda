#!/usr/bin/env bash
# ==============================================================================
# KadCoda Platform - Production Zero-Downtime Deployment Script
# ==============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/kadcoda}"
BRANCH="${BRANCH:-main}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:8080/api/v1/health}"
MAX_RETRIES=15
SLEEP_SECONDS=3

echo "========================================================"
echo "[KadCoda Deploy] Starting deployment at $(date -u +"%Y-%m-%dT%H:%M:%SZ")"
echo "========================================================"

if [ -d "$APP_DIR" ]; then
  cd "$APP_DIR"
else
  echo "[KadCoda Deploy] Using current working directory: $(pwd)"
fi

if [ ! -f ".env" ]; then
  echo "[ERROR] Production .env file is missing in $(pwd). Aborting deployment."
  exit 1
fi

echo "[1/4] Fetching latest changes from origin/${BRANCH}..."
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"

echo "[2/4] Building and recreating Docker Compose services..."
docker compose up -d --build --remove-orphans

echo "[3/4] Waiting for KadCoda Backend API health check (${HEALTH_URL})..."
attempt=1
until curl --silent --fail --max-time 5 "$HEALTH_URL" > /dev/null; do
  if [ "$attempt" -ge "$MAX_RETRIES" ]; then
    echo "[ERROR] Backend health check failed after ${MAX_RETRIES} attempts!"
    docker compose ps
    docker compose logs --tail=50 backend
    exit 1
  fi
  echo "  -> Waiting for backend to become healthy (attempt ${attempt}/${MAX_RETRIES})..."
  attempt=$((attempt + 1))
  sleep "$SLEEP_SECONDS"
done

echo "[4/4] Pruning dangling Docker images and verifying running containers..."
docker image prune -f
docker ps --filter "name=kadcoda_"

echo "========================================================"
echo "[KadCoda Deploy] Deployment completed successfully!"
echo "========================================================"
