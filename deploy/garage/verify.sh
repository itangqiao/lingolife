#!/usr/bin/env bash
# Run only on an isolated machine/runner with free ports 3900/3903.
set -euo pipefail
umask 077
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
command -v docker >/dev/null
command -v npm >/dev/null
command -v openssl >/dev/null
# Never touch the user's existing standalone Compose project.
if [[ -n "$(docker ps -aq --filter label=com.docker.compose.project=lingolife-object-storage)" ]]; then
  echo "Existing Garage project found; refusing isolated verification." >&2; exit 1
fi
tmp="$(mktemp -d)"
export GARAGE_STATE_DIR="$tmp/state"
export COMPOSE_PROJECT_NAME="lingolife-garage-verification-$(openssl rand -hex 8)"
export PILOT_ID="$(openssl rand -hex 16)"
compose() { docker compose -f "$repo/deploy/garage/compose.yaml" "$@"; }
cleanup() { compose down >/dev/null 2>&1 || true; rm -rf -- "$tmp"; }
trap cleanup EXIT
# npm dependency stays outside the application workspace until the runtime lockfile is generated.
npm install --prefix "$tmp" --no-save --package-lock=false --ignore-scripts --no-audit --no-fund @aws-sdk/client-s3@3.926.0
cp "$repo/deploy/garage/s3-adapter.mjs" "$repo/deploy/garage/s3-smoke.mjs" "$tmp/"
bash "$repo/deploy/garage/up.sh"
set -a
# shellcheck disable=SC1090
source "$GARAGE_STATE_DIR/bootstrap.env"
set +a
ready() {
  for i in {1..60}; do
    if curl -sSf --max-time 2 http://127.0.0.1:3903/health >/dev/null 2>&1; then return; fi
    sleep 2
  done
  echo "Garage health check timed out" >&2; return 1
}
ready
node "$tmp/s3-smoke.mjs" write
compose stats --no-stream
compose up -d --force-recreate
ready
node "$tmp/s3-smoke.mjs" recreated
du -sh "$GARAGE_STATE_DIR/meta" "$GARAGE_STATE_DIR/data"
