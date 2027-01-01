# KadCoda (کدکدا) Platform

Full-stack Persian e-learning platform built in a flat monorepo layout where the Go API backend and React SPA frontend share the repository root.

> **Pre-Launch Notice:** Payment and DRM provider adapters (`pkg/payment/zarinpal.go`, `pkg/drm/spotplayer.go`) are currently pre-launch stubs pending final production hardening. Do **not** accept real customer payments until all pre-launch integration and verification gates are complete.

---

## Architecture Overview

- **Backend (`/cmd`, `/internal`, `/pkg`):** Go 1.23, Gin, GORM, PostgreSQL 15, Redis 7 (rate limiting, OTP/session store, HTTP caching), JWT auth, and disk-backed upload storage (`signatures/` public, `resumes/` private admin-only).
- **Frontend (`/src`, `/public`, `index.html`):** React 19, Vite, Tailwind CSS, React Router, TanStack Query, served in production behind Nginx (`frontend/nginx.conf`).
- **Infrastructure (`docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`):** Multi-stage Docker builds rooted at `.`, backend bound to `127.0.0.1:8080`, Nginx exposed on port `80` (TLS terminated by an external reverse proxy/ingress).

---

## Prerequisites

- **Go** `1.23`
- **Node.js** `22` (with `npm`)
- **Docker** & **Docker Compose v2** (`docker compose`)

---

## Local Development Setup

1. **Create your local `.env` file** from the template:
   ```bash
   cp .env.example .env
   ```

2. **Generate strong random secrets** and populate `JWT_SECRET`, `DB_PASSWORD`, and `REDIS_PASSWORD` in `.env`:
   ```bash
   openssl rand -hex 32
   ```
   - Startup configuration validation fails closed if `JWT_SECRET` is empty, too short, or matches known placeholder strings.
   - In `production` and `staging`, strong `DB_PASSWORD`, `REDIS_PASSWORD`, and explicit non-localhost `CORS_ALLOWED_ORIGINS` are also required.
   - Setting `APP_ENV=development` locally enables optional development seed accounts (disabled automatically in `staging` and `production`). Never commit `.env` or use development credentials on servers.

3. **Run the full stack with Docker Compose:**
   ```bash
   docker compose up -d --build
   ```
   - Backend liveness probe: `GET http://127.0.0.1:8080/healthz`
   - Backend readiness probe: `GET http://127.0.0.1:8080/readyz`
   - Frontend (via Nginx): `http://localhost:80`

---

## Core Verification Commands

Run from the repository root:

```bash
# Backend dependency lock, static checks & tests
go mod tidy
go vet ./...
go test -race ./...

# Frontend dependencies, lint & production build
npm ci              # or `npm install` until package-lock.json is committed
npm run lint
npm run build

# Container stack build & run
docker compose up -d --build
```

---

## Release & Operations

See [`CI_CD_SETUP.md`](./CI_CD_SETUP.md) for GitHub Actions CI checks, branch protection rules, manual `production` environment approvals, SHA-pinned releases, and rollback procedures.
