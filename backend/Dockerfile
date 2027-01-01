# ==============================================================================
# Stage 1: Builder (Flat-Repo Root Context: .)
# ==============================================================================
# TODO: pin @sha256 digest after first verified pull
FROM golang:1.23-alpine3.21 AS builder

RUN apk add --no-cache git ca-certificates tzdata

WORKDIR /src

# Require both go.mod and go.sum for reproducible, cryptographically verified builds
COPY go.mod go.sum ./
RUN go mod download && go mod verify

# Copy Go backend source tree only (excluding frontend files)
COPY cmd ./cmd
COPY internal ./internal
COPY pkg ./pkg

# Compile a reproducible statically linked Linux binary with debug symbols stripped
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /app/api ./cmd/api

# ==============================================================================
# Stage 2: Production
# ==============================================================================
# TODO: pin @sha256 digest after first verified pull
FROM alpine:3.21

RUN apk add --no-cache ca-certificates tzdata && \
    addgroup -S kadcoda && adduser -S kadcoda -G kadcoda

WORKDIR /app

COPY --from=builder /app/api /app/api

# Pre-create persistent upload directories (public signatures + private resumes)
RUN mkdir -p /app/uploads/signatures /app/uploads/resumes && \
    chown -R kadcoda:kadcoda /app && \
    chmod 755 /app/uploads /app/uploads/signatures && \
    chmod 750 /app/uploads/resumes

USER kadcoda

ENV UPLOAD_DIR=/app/uploads

EXPOSE 8080

CMD ["/app/api"]
