# ==============================================================================
# Stage 1: Builder
# ==============================================================================
FROM golang:1.23-alpine AS builder

RUN apk add --no-cache git ca-certificates tzdata

WORKDIR /src

# Cache Go modules before copying full source tree
COPY go.mod ./
RUN go mod download

# Copy application source code
COPY . .

# Compile a statically linked Linux binary with debug symbols stripped
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /app/api ./cmd/api

# ==============================================================================
# Stage 2: Production
# ==============================================================================
FROM alpine:latest

RUN apk add --no-cache ca-certificates tzdata && \
    addgroup -S kadcoda && adduser -S kadcoda -G kadcoda

WORKDIR /app

COPY --from=builder /app/api /app/api
RUN chown -R kadcoda:kadcoda /app

USER kadcoda

EXPOSE 8080

CMD ["/app/api"]
