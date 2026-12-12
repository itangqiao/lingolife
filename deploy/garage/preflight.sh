#!/usr/bin/env bash
# Read-only inventory. No Docker start/pull, database mutation, or object copy.
set -euo pipefail
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
echo "Architecture: $(uname -m)"
echo "Node: $(node --version)"
GIT_OPTIONAL_LOCKS=0 git -C "$repo" status --short
df -h "$repo"
state="${GARAGE_STATE_DIR:-$HOME/.local/share/lingolife-garage}"
echo "Garage storage location: $state"
if [[ -d "$state" ]]; then
  df -h "$state"
  du -sh "$state/meta" "$state/data" 2>/dev/null || echo "Existing storage size unavailable"
else
  df -h "$HOME"
  echo "Default state directory not present (no initialization performed)"
fi
if command -v docker >/dev/null; then
  docker compose version || true
  docker info --format 'Docker server: {{.Architecture}}' || true
  docker ps --format '{{.Names}} {{.Ports}}' || true
  docker image inspect dxflrs/garage:v2.6.0 --format 'Existing Garage image: {{.Architecture}} {{.Size}} bytes' 2>/dev/null || echo 'Garage image not present or Docker unavailable (no pull)'
  containers="$(docker ps -q --filter label=com.docker.compose.project=lingolife-object-storage 2>/dev/null || true)"
  if [[ -n "$containers" ]]; then
    while IFS= read -r id; do
      [[ -n "$id" ]] && docker stats --no-stream "$id" || true
    done <<< "$containers"
  fi
else echo "Docker unavailable"; fi
if command -v lsof >/dev/null; then
  for port in 3000 5173 55432 3900 3903; do lsof -nP -iTCP:"$port" -sTCP:LISTEN || true; done
fi
echo "Read-only media inventory (paths, bytes and SHA-256)"
(cd "$repo/apps/api" && TS_NODE_PROJECT="$repo/apps/api/tsconfig.json" node -r ts-node/register ../../deploy/garage/media-recovery.ts inventory "$repo/apps/web/public/media/story")
