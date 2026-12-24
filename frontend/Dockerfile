# ==============================================================================
# Stage 1: Builder (React 19 + Vite 8 — Flat-Repo Root Context: .)
# ==============================================================================
FROM node:22-alpine AS builder

WORKDIR /app

# Install frontend dependencies with layer caching (supports repos with or without package-lock.json)
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then \
      npm ci --no-audit --no-fund; \
    else \
      npm install --no-audit --no-fund; \
    fi

# Copy frontend source and configuration files only (excluding Go backend)
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src

# Default to same-origin /api/v1 so Nginx reverse-proxies seamlessly in production
ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

# ==============================================================================
# Stage 2: Production (Nginx Alpine)
# ==============================================================================
FROM nginx:alpine

# Use canonical Nginx configuration (SPA fallback + /api/ + /uploads/signatures/ only)
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

# Copy compiled static SPA assets from Stage 1
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
