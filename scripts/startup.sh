#!/bin/sh
set -eu

timestamp() {
  date -u '+%Y-%m-%dT%H:%M:%SZ'
}

log() {
  printf '[%s] %s\n' "$(timestamp)" "$*"
}

fail() {
  log "ERROR: $*" >&2
  exit 1
}

log "Application startup beginning"

[ -n "${DB_URL:-}" ] || fail "DB_URL is required"

log "Running database migrations..."
node dist/database/scripts/migrate.js
log "Database migrations completed"

log "Starting production server..."
exec node dist/main.js
