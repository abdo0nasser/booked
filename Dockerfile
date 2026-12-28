# Shared build image: Node provides the runtime, Bun only installs and builds.
FROM node:24.24.0-alpine3.25 AS build-base
WORKDIR /app

COPY --from=oven/bun:1-alpine /usr/local/bin/bun /usr/local/bin/bun

# Build stage: install all dependencies (including dev) and compile to dist/.
FROM build-base AS builder
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun run build

# Production dependencies stage: install only what the app needs at runtime.
FROM build-base AS production-dependencies
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

# Runtime stage: Node only. No Bun, source, dev dependencies, or build tooling.
FROM node:24.24.0-alpine3.25 AS runtime
WORKDIR /app

ENV NODE_ENV=production

# Copy only the compiled app and its runtime dependencies.
COPY --from=production-dependencies /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

# Migrations are read at runtime by dist/database/scripts/migrate.js.
COPY --from=builder /app/src/database/migrations ./src/database/migrations

# package.json is needed for "type": "module" so Node treats dist as ESM.
COPY package.json ./
COPY scripts/startup.sh ./scripts/startup.sh
COPY scripts/healthcheck.mjs ./scripts/healthcheck.mjs
COPY scripts/provision-storage.mjs ./scripts/provision-storage.mjs

RUN chmod +x ./scripts/startup.sh

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "scripts/healthcheck.mjs"]

# Run migrations, then start the production server.
CMD ["./scripts/startup.sh"]
