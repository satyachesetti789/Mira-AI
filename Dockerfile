# ---- Stage 1: Build React + Vite frontend ----
FROM node:22-bookworm-slim AS builder
WORKDIR /app

# Native toolchain fallback in case better-sqlite3 needs to compile from source
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then \
      npm ci --include=dev --no-audit --no-fund; \
    else \
      npm install --include=dev --no-audit --no-fund; \
    fi

COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
RUN npm run build

# ---- Stage 2: Production runtime (Node + SQLite) ----
FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV TZ=Asia/Kolkata
ENV DB_PATH=/app/data/mira.db

# Native toolchain fallback for better-sqlite3 + curl for local Docker healthcheck
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates curl \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then \
      npm ci --omit=dev --no-audit --no-fund; \
    else \
      npm install --omit=dev --no-audit --no-fund; \
    fi

COPY server ./server
COPY --from=builder /app/dist ./dist

# Do NOT declare a Docker VOLUME instruction here — Railway's builder rejects it.
# Attach persistent storage at /app/data via Railway Volumes, Render Disk, or docker-compose.yml.
RUN mkdir -p /app/data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT:-3000}/api/health" || exit 1

CMD ["node", "server/index.js"]
