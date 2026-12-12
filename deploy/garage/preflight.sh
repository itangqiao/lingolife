#!/usr/bin/env bash
# Read-only inventory. No Docker start/pull, database mutation, or object copy.
set -euo pipefail
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
echo "Architecture: $(uname -m)"
echo "Node: $(node --version)"
git -C "$repo" status --short
df -h "$repo"
if command -v docker >/dev/null; then
  docker compose version || true
  docker info --format 'Docker server: {{.Architecture}}' || true
  docker ps --format '{{.Names}} {{.Ports}}' || true
else echo "Docker unavailable"; fi
if command -v lsof >/dev/null; then
  for port in 3000 5173 55432 3900 3903; do lsof -nP -iTCP:"$port" -sTCP:LISTEN || true; done
fi
echo "Read-only media inventory (paths, bytes and SHA-256)"
(cd "$repo/apps/api" && node -r ts-node/register ../../deploy/garage/media-recovery.ts inventory "$repo/apps/web/public/media/story")
