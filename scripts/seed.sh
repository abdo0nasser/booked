#!/bin/sh
# Seeds the local development database.
# Safety guards (DB_URL, production, non-local host) live in seed.ts.
set -eu

log() {
  printf '[%s] %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$*"
}

# Wait for Postgres only when we can: DB_URL exported and pg_isready installed.
# DB_URL is not sourced from .env here; Bun loads .env for seed.ts itself.
if [ -n "${DB_URL:-}" ] && command -v pg_isready >/dev/null 2>&1; then
  log "Waiting for Postgres..."
  attempts=0
  until pg_isready -q -d "$DB_URL"; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge 30 ]; then
      log "ERROR: Postgres not ready after 30s"
      exit 1
    fi
    sleep 1
  done
fi

log "Seeding local development database..."
bun run src/database/scripts/seed.ts
log "Database seeding completed"
