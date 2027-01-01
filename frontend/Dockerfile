# ==============================================================================
# Stage 1: Builder (React 19 + Vite 8 — Flat-Repo Root Context: .)
# ==============================================================================
# TODO: pin @sha256 digest after first verified pull
FROM node:22-alpine3.21 AS builder

WORKDIR /app

# Install frontend dependencies with layer caching.
# TODO: Once package-lock.json is committed in repo root, tighten to:
#   COPY package.json package-lock.json ./
#   RUN npm ci --no-audit --no-fund
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then \
      npm ci --no-audit --no-fund; \
    else \
      npm install --no-audit --no-fund; \
    fi

# Copy existing frontend source and configuration files only (excluding Go backend)
COPY index.html vite.config.js eslint.config.js ./
COPY public ./public
COPY src ./src

# Default to same-origin /api/v1 so Nginx reverse-proxies seamlessly in production
ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# ==============================================================================
# Stage 2: Production (Nginx Alpine)
# ==============================================================================
# TODO: pin @sha256 digest after first verified pull
FROM nginx:1.27-alpine

# Use canonical Nginx configuration (SPA fallback + /api/ + /uploads/signatures/ only)
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

# Copy compiled static SPA assets from Stage 1
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
