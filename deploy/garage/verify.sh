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
# Use a uniquely created scratch directory. The CI fallback may clean only
# this directory under the hosted runner's RUNNER_TEMP, never user storage.
scratch_parent="${TMPDIR:-/tmp}"
if [[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_OS:-}" == Linux ]]; then
  scratch_parent="${RUNNER_TEMP:?runner scratch directory required}"
fi
tmp="$(mktemp -d "$scratch_parent/lingolife-garage.XXXXXXXX")"
export GARAGE_STATE_DIR="$tmp/state"
export COMPOSE_PROJECT_NAME="lingolife-garage-verification-$(openssl rand -hex 8)"
export PILOT_ID="$(openssl rand -hex 16)"
compose() { docker compose -f "$repo/deploy/garage/compose.yaml" "$@"; }
cleanup() {
  local status=$?
  trap - EXIT
  # An incomplete initialization has no container to stop. If teardown
  # fails, retain the scratch files rather than deleting active bind mounts.
  if [[ -f "$GARAGE_STATE_DIR/bootstrap.env" ]]; then
    if ! compose down >/dev/null 2>&1; then
      echo "Garage teardown failed; retained isolated scratch: $tmp" >&2
      exit 1
    fi
  fi
  if ! rm -rf -- "$tmp"; then
    # Garage may create root-owned block files inside its disposable mount.
    # Never invoke sudo on a developer machine or outside this CI scratch.
    if [[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_OS:-}" == Linux &&
          -n "${RUNNER_TEMP:-}" && "$tmp" == "$RUNNER_TEMP"/lingolife-garage.* &&
          "$(dirname "$tmp")" == "$RUNNER_TEMP" && ! -L "$tmp" ]]; then
      sudo -n rm -rf -- "$tmp" || exit 1
    else
      echo "Scratch cleanup requires manual inspection: $tmp" >&2
      exit 1
    fi
  fi
  [[ ! -e "$tmp" ]] || exit 1
  echo "PASS: isolated Garage scratch cleanup"
  exit "$status"
}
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
if [[ "${LINGO_VERIFY_RUNTIME:-0}" == 1 ]]; then
  export LINGO_MEDIA_PROVIDER=s3 LINGO_S3_ENDPOINT=http://127.0.0.1:3900 LINGO_S3_REGION=garage LINGO_S3_BUCKET=lingolife
  export LINGO_S3_ACCESS_KEY="$GARAGE_DEFAULT_ACCESS_KEY" LINGO_S3_SECRET_KEY="$GARAGE_DEFAULT_SECRET_KEY" LINGO_S3_INTEGRATION=1
  (cd "$repo/apps/api" && node --test -r ts-node/register src/modules/studio/media/studio-generated-s3.test.ts)
  export LINGO_RECOVERY_RECEIPT="$tmp/recovery-receipt.json"
  (cd "$repo/apps/api" && node --test -r ts-node/register src/modules/studio/media/studio-media-recovery.test.ts)
  (cd "$repo/apps/api" && bash "$repo/deploy/garage/verify-joint-recovery.sh" "$LINGO_RECOVERY_RECEIPT" "$tmp")
  (cd "$repo/apps/api" && node --test -r ts-node/register src/modules/studio/media/studio-all-media.test.ts)
  if [[ "${LINGO_VERIFY_BROWSER:-0}" == 1 ]]; then
    (cd "$repo/apps/api" && TS_NODE_PROJECT="$repo/apps/api/tsconfig.json" node -r ts-node/register "$repo/deploy/garage/verify-media-browser.cjs")
  fi
fi
du -sh "$GARAGE_STATE_DIR/meta" "$GARAGE_STATE_DIR/data"
