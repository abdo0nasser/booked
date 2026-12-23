#!/bin/sh
set -eu

timestamp() {
  date -u '+%Y-%m-%dT%H:%M:%SZ'
}

log() {
  printf '[%s] %s\n' "$(timestamp)" "$*"
}

log "Generating database migration..."
bun run db:generate
log "Database migration generation completed"
