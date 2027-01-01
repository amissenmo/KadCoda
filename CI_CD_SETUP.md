# KadCoda Platform — CI/CD & Controlled Single-Node Release Guide

This document explains how to configure GitHub Actions CI checks, branch protection, manual release approvals, and a production Linux VPS for **controlled single-node releases** of the **KadCoda** platform (flat-repository layout: Go 1.23 backend and React 19 + Vite frontend share the repository root).

> **Restart Window Notice:** Single-node Docker Compose releases (`docker compose up -d --build --remove-orphans`) recreate running containers and introduce a **brief restart window**. This workflow is **not** zero-downtime—schedule production releases during low-traffic periods and verify rollback readiness beforehand.

---

## 1. GitHub Branch Protection & Environment Setup

1. **Protect the `main` Branch** (**Settings → Branches → Branch protection rules**):
   - Require pull requests before merging.
   - Require status checks to pass before merging, selecting the jobs from `.github/workflows/ci.yml`:
     - `Backend Verify & Test` (`backend`)
     - `Frontend Lint & Build` (`frontend`)
     - `Validate Docker Compose Config` (`compose-check`)
   - Disallow force pushes and direct pushes without review.

2. **Create the `production` GitHub Environment** (**Settings → Environments → New environment → `production`**):
   - Enable **Required reviewers** and assign release approvers.
   - Store all production SSH secrets scoped to the `production` environment (not repository-wide where PR workflows could touch them).

---

## 2. Required `production` Environment Secrets

Add the following secrets inside the `production` GitHub Environment:

| Secret Name | Required | Description / Example |
| :--- | :---: | :--- |
| `SERVER_IP` | Yes | Public IPv4 address or hostname of the production VPS (e.g., `185.141.212.10`). |
| `SERVER_USER` | Yes | Dedicated SSH deploy user on the VPS (e.g., `deploy`). |
| `SERVER_SSH_KEY` | Yes | Private SSH key (`id_ed25519`) authorized in `~/.ssh/authorized_keys` for `SERVER_USER`. |
| `SERVER_PORT` | Optional | Custom SSH port if different from `22`. |
| `APP_DIR` | Optional | Absolute path to the repository on the server (defaults to `/opt/kadcoda`). |
| `SERVER_SSH_FINGERPRINT` | Recommended | VPS SSH host key fingerprint for strict host verification (uncomment `fingerprint` in `.github/workflows/deploy.yml` once recorded). |

---

## 3. Production VPS Initial Setup

1. **Install Docker Engine & Compose Plugin** using the official APT repository instructions rather than piping remote scripts to a shell:
   - Follow the official guide: <https://docs.docker.com/engine/install/ubuntu/>
   - Verify with `docker --version` and `docker compose version`.
   - **Security note:** Adding a user to the `docker` group grants **root-equivalent privileges** on the host. Restrict SSH access for `SERVER_USER` to key-only authentication, protect the deploy key, and consider rootless Docker or restricted `sudo` wrappers if tighter host isolation is needed.

2. **Clone the Repository** into `/opt/kadcoda`:
   ```bash
   sudo mkdir -p /opt/kadcoda
   sudo chown -R "$USER:$USER" /opt/kadcoda
   git clone <YOUR_GIT_REPO_URL> /opt/kadcoda
   cd /opt/kadcoda
   chmod +x scripts/deploy.sh
   ```

3. **Create the Production `.env` File** (never commit `.env` to Git):
   ```bash
   cp .env.example .env
   chmod 600 .env
   nano .env
   ```
   Generate strong random secrets (`openssl rand -hex 32`) and populate:
   - `APP_ENV=production` (dev-only fallback seeds are disabled outside `development`)
   - `VITE_API_URL=/api/v1` (same-origin reverse proxy via Nginx)
   - `JWT_SECRET` (at least 32 chars, no placeholder words)
   - `DB_PASSWORD` & `REDIS_PASSWORD` (required by `docker-compose.yml` and startup validation)
   - `CORS_ALLOWED_ORIGINS` (explicit HTTPS domains only; no `*` or `localhost`)
   - `TRUSTED_PROXIES` (matching your reverse proxy / Docker network CIDRs)
   - `SMS_IR_API_KEY`, `ZARINPAL_MERCHANT_ID`, `ZARINPAL_SANDBOX`, `SPOTPLAYER_API_KEY`
   - `ADMIN_MOBILE` & `ADMIN_PASSWORD` (leave `TEST_STUDENT_*` empty in production)

---

## 4. Architecture, Volumes & Upload Isolation

- **Flat-Repo Docker Context:** Both `backend/Dockerfile` and `frontend/Dockerfile` build from `context: .` using concrete base image tags (`golang:1.23-alpine3.21`, `alpine:3.21`, `node:22-alpine3.21`, `nginx:1.27-alpine`) and the root `.dockerignore`.
- **Network Isolation:** `kadcoda_backend` binds only to `127.0.0.1:8080:8080` for local readiness checks (`GET /readyz`), while `kadcoda_frontend` listens on port `80` behind your external TLS-terminating reverse proxy/ingress.
- **Persistent Uploads (`uploads_data`):** Mounted at `/app/uploads` in `kadcoda_backend`:
  - `/app/uploads/signatures/`: Public certificate signature images, proxied exclusively via Nginx `location ^~ /uploads/signatures/`.
  - `/app/uploads/resumes/`: Private collaboration resumes (PDF/DOCX), blocked at Nginx (`location ^~ /uploads/ { return 404; }`) and downloadable only by authenticated admins via `GET /api/v1/admin/uploads/resumes/:filename`.

---

## 5. CI, Manual Release & Rollback Workflow

1. **Automated CI (`.github/workflows/ci.yml`):**
   - Runs on every `pull_request` and `push` to `main` with least-privilege `permissions: { contents: read }`.
   - Verifies `go.sum`, `go mod verify`, `go vet ./...`, `go build`, `go test -mod=readonly -v -race ./...`, frontend lint + production build, and `docker compose config -q`.
   - **Never deploys automatically.**

2. **Manual Approved Production Release (`.github/workflows/deploy.yml`):**
   - Triggered manually via **Actions → KadCoda Production Release → Run workflow**.
   - Optionally supply an exact 40-character `commit_sha` (defaults to the selected branch HEAD).
   - `verify` re-runs the full backend & frontend verification suite on that exact SHA.
   - `deploy` pauses for manual reviewer approval in the `production` GitHub Environment, then runs `./scripts/deploy.sh "$DEPLOY_SHA"` over SSH.
   - `scripts/deploy.sh` refuses dirty tracked files, records the previous SHA in `.last_deployed_sha`, tags the running backend/frontend images as `:previous`, checks out the exact SHA in detached HEAD mode, runs `docker compose up -d --build --remove-orphans`, polls `http://127.0.0.1:8080/readyz` and `http://127.0.0.1:80/`, and prunes only dangling images older than 24 hours.

3. **Rolling Back a Failed or Bad Release:**
   - Re-run `./scripts/deploy.sh` on the VPS (or trigger `deploy.yml`) with the previous commit SHA recorded in `.last_deployed_sha`:
     ```bash
     cd /opt/kadcoda
     ./scripts/deploy.sh "$(cat .last_deployed_sha)"
     ```
   - The previous container images remain tagged locally as `kadcoda-backend:previous` and `kadcoda-frontend:previous` for emergency inspection or recovery.
