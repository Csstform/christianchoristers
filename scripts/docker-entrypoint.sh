#!/bin/sh
set -eu

UPLOADS_DIR="${UPLOADS_DIR:-/data/uploads}"

ensure_uploads_writable() {
  mkdir -p "$UPLOADS_DIR"

  # Fresh Docker named volumes are root-owned; the app runs as node.
  if [ "$(id -u)" = "0" ]; then
    if ! gosu node test -w "$UPLOADS_DIR"; then
      echo "[entrypoint] Fixing ownership on $UPLOADS_DIR for user node…"
      chown -R node:node "$UPLOADS_DIR"
    fi
  elif [ ! -w "$UPLOADS_DIR" ]; then
    echo "[entrypoint] ERROR: $UPLOADS_DIR is not writable by $(id -un) (uid=$(id -u))." >&2
    echo "[entrypoint] Mount permissions must allow the app user to write uploads." >&2
    exit 1
  fi
}

run_app() {
  if [ "$(id -u)" = "0" ]; then
    exec gosu node "$@"
  fi
  exec "$@"
}

ensure_uploads_writable

echo "[entrypoint] Applying database migrations…"
if [ "$(id -u)" = "0" ]; then
  gosu node node /app/scripts/run-migrate.mjs
else
  node /app/scripts/run-migrate.mjs
fi

echo "[entrypoint] Starting Next.js…"
run_app npm run start
