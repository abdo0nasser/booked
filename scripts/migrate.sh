#!/bin/sh
set -eu

timestamp() {
  date -u '+%Y-%m-%dT%H:%M:%SZ'
}

log() {
  printf '[%s] %s\n' "$(timestamp)" "$*"
}

if [ -z "${DB_URL:-}" ] && [ -f .env ]; then
  set -a # export every variable defined from here on
  . ./.env
  set +a
fi

[ -n "${DB_URL:-}" ] || {
  log "ERROR: DB_URL is required"
  exit 1
}

log "Running database migrations..."
bun run db:migrate

log "Database migrations completed"
