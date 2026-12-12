#!/usr/bin/env bash
set -euo pipefail
umask 077
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
state="${GARAGE_STATE_DIR:-$HOME/.local/share/lingolife-garage}"
command -v docker >/dev/null
command -v openssl >/dev/null
docker compose version >/dev/null
docker info >/dev/null
mkdir -p "$state"
state="$(cd "$state" && pwd -P)"
case "$state/" in "$repo/"*) echo "Storage must be outside this checkout" >&2; exit 1;; esac
export GARAGE_STATE_DIR="$state"
config="$state/garage.toml"
bootstrap="$state/bootstrap.env"
if [[ ! -e "$config" && ! -e "$bootstrap" ]]; then
  # Refuse to initialize credentials over pre-existing storage.
  if [[ -e "$state/meta" || -e "$state/data" ]]; then
    echo "Existing storage without configuration; recover it manually." >&2
    exit 1
  fi
  mkdir "$state/meta" "$state/data"
  (
    set -o noclobber
    cat > "$config" <<EOF
metadata_dir = "/var/lib/garage/meta"
data_dir = "/var/lib/garage/data"
db_engine = "sqlite"
replication_factor = 1
rpc_bind_addr = "[::]:3901"
rpc_public_addr = "127.0.0.1:3901"
rpc_secret = "$(openssl rand -hex 32)"

[s3_api]
s3_region = "garage"
api_bind_addr = "[::]:3900"
root_domain = ".s3.garage.localhost"

[admin]
api_bind_addr = "[::]:3903"
admin_token = "$(openssl rand -base64 32)"
metrics_token = "$(openssl rand -base64 32)"
EOF
    cat > "$bootstrap" <<EOF
GARAGE_DEFAULT_ACCESS_KEY=GK$(openssl rand -hex 12)
GARAGE_DEFAULT_SECRET_KEY=$(openssl rand -hex 32)
GARAGE_DEFAULT_BUCKET=lingolife
EOF
  )
fi
if [[ ! -f "$config" || ! -f "$bootstrap" || ! -d "$state/meta" || ! -d "$state/data" ]]; then
  echo "Incomplete existing state; recover it without overwriting credentials." >&2
  exit 1
fi
chmod 600 "$config" "$bootstrap"
docker compose -f "$repo/deploy/garage/compose.yaml" config --quiet
docker compose -f "$repo/deploy/garage/compose.yaml" up -d
echo "S3: http://127.0.0.1:3900; Admin: http://127.0.0.1:3903"
echo "State directory: $state (keep configuration and credentials private)"
docker compose -f "$repo/deploy/garage/compose.yaml" ps
