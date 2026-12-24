# KadCoda Platform — CI/CD & Production Deployment Guide

This document explains how to configure GitHub Actions secrets and prepare your production Linux VPS for automated, zero-downtime deployments of the **KadCoda** platform (flat-repository layout: Go backend and React 19 + Vite 8 frontend share the repository root).

---

## 1. Required GitHub Repository Secrets

Navigate to your GitHub repository:
**Settings → Secrets and variables → Actions → New repository secret** and add the following secrets:

| Secret Name | Required | Description / Example |
| :--- | :---: | :--- |
| `SERVER_IP` | Yes | Public IPv4 address or hostname of the production VPS (e.g., `185.141.212.10`). |
| `SERVER_USER` | Yes | SSH user with Docker & Git permissions on the VPS (e.g., `ubuntu` or `deploy`). |
| `SERVER_SSH_KEY` | Yes | Private SSH key (`id_ed25519` or `id_rsa`) matching an entry in `~/.ssh/authorized_keys` on the VPS. |
| `SERVER_PORT` | Optional | Custom SSH port if different from `22`. |
| `APP_DIR` | Optional | Absolute path to the repository on the server (defaults to `/opt/kadcoda`). |

---

## 2. Production Server Initial Setup

1. **Install Docker & Docker Compose Plugin** on your Linux server:
   ```bash
   curl -fsSL https://get.docker.com | sh
   sudo usermod -aG docker $USER
   ```

2. **Clone the Repository** into `/opt/kadcoda`:
   ```bash
   sudo mkdir -p /opt/kadcoda
   sudo chown -R $USER:$USER /opt/kadcoda
   git clone <YOUR_GIT_REPO_URL> /opt/kadcoda
   cd /opt/kadcoda
   chmod +x scripts/deploy.sh
   ```

3. **Create the Production `.env` File** (Never commit `.env` to Git):
   ```bash
   cp .env.example .env
   nano .env
   ```
   Populate `.env` with strong production credentials:
   - `APP_ENV=production` (never use `development` in production; fallback test seeds are disabled outside `development`)
   - `VITE_API_URL=/api/v1` (same-origin reverse proxy via Nginx)
   - `UPLOAD_DIR=./uploads` (Docker Compose mounts persistent volume `uploads_data` at `/app/uploads`)
   - `DB_PASSWORD`: Strong PostgreSQL password
   - `JWT_SECRET`: High-entropy 256-bit secret key
   - `SMS_IR_API_KEY`: Production `sms.ir` API key
   - `ZARINPAL_MERCHANT_ID` & `ZARINPAL_SANDBOX=false`
   - `SPOTPLAYER_API_KEY`: Production SpotPlayer API key
   - `ADMIN_MOBILE` & `ADMIN_PASSWORD`: Strong initial administrator credentials (leave `TEST_STUDENT_*` empty in production)

---

## 3. Architecture, Volumes & Upload Isolation

- **Flat-Repo Docker Context**: Both `backend/Dockerfile` and `frontend/Dockerfile` build with `context: .` and share the root `.dockerignore` to exclude `node_modules/`, `dist/`, `.git/`, and `.env`.
- **Network Isolation**: The backend container binds only to `127.0.0.1:8080:8080` on the host (reachable by `scripts/deploy.sh` health checks) while external HTTP traffic enters solely through the `frontend` Nginx container.
- **Persistent Uploads (`uploads_data`)**: Mounted at `/app/uploads` in `kadcoda_backend`:
  - `/app/uploads/signatures/`: Public certificate signature images, proxied exclusively via Nginx `location ^~ /uploads/signatures/`.
  - `/app/uploads/resumes/`: Private collaboration resumes (PDF/DOCX). Blocked at Nginx (`location ^~ /uploads/ { return 404; }`) and downloadable **only** by authenticated admins via `GET /api/v1/admin/uploads/resumes/:filename`.

---

## 4. How the Pipeline Works

1. **Push to `main`**: Every push to `main` triggers `.github/workflows/deploy.yml`.
2. **Test Stage (`test`)**:
   - Sets up Go `1.23` and Node.js `22`.
   - Executes `go test ./... -v -race` across all backend packages (including `pkg/security`, `pkg/storage`, and `internal/services`).
   - Runs `npm run lint` and verifies the React 19 + Vite 8 production build (`npm run build` with `VITE_API_URL=/api/v1`).
   - Validates `docker compose config -q`.
3. **Deploy Stage (`deploy`)**:
   - Runs **only** if all tests, lint, build, and Compose config checks pass.
   - Connects to the VPS over SSH using `appleboy/ssh-action` and executes `./scripts/deploy.sh`.
   - Pulls the latest `main` commit, runs `docker compose up -d --build --remove-orphans`, verifies `http://127.0.0.1:8080/api/v1/health` returns HTTP 200, and prunes dangling images.
