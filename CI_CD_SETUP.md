# KadCoda Platform — CI/CD & Production Deployment Guide

This document explains how to configure GitHub Actions secrets and prepare your production Linux VPS for automated, zero-downtime deployments of the **KadCoda** platform.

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
   - `DB_PASSWORD`: Strong PostgreSQL password
   - `JWT_SECRET`: High-entropy 256-bit secret key
   - `SMS_IR_API_KEY`: Production `sms.ir` API key
   - `ZARINPAL_MERCHANT_ID` & `ZARINPAL_SANDBOX=false`
   - `SPOTPLAYER_API_KEY`: Production SpotPlayer API key

---

## 3. How the Pipeline Works

1. **Push to `main`**: Every push to `main` triggers `.github/workflows/deploy.yml`.
2. **Test Stage (`test`)**:
   - Sets up Go `1.23` and Node.js `22`.
   - Executes `go test ./... -v -race` across `pkg/security` and `internal/services`.
   - Verifies the React 19 + Vite 8 production build (`npm run build`).
3. **Deploy Stage (`deploy`)**:
   - Runs **only** if all tests and build checks pass.
   - Connects to the VPS over SSH using `appleboy/ssh-action` and executes `./scripts/deploy.sh`.
   - Pulls the latest `main` commit, runs `docker compose up -d --build --remove-orphans`, verifies `/api/v1/health` returns HTTP 200, and prunes dangling images.
