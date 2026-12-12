#!/usr/bin/env bash
# Called by isolated Garage CI only. All Docker and DB state is disposable.
set -euo pipefail
umask 077
receipt="$1"
tmp="$2"
name="lingolife-joint-pg-$(openssl rand -hex 8)"
cleanup_pg(){ docker rm -f "$name" >/dev/null 2>&1 || true; }
trap cleanup_pg EXIT
docker run -d --name "$name" -e POSTGRES_PASSWORD=isolated-recovery-only postgres:16-alpine >/dev/null
# The image entrypoint starts a socket-only temporary server during initdb.
# Wait for the final TCP listener and an actual authenticated query.
pg_ready=0
for i in {1..60}; do
  if docker exec -e PGPASSWORD=isolated-recovery-only "$name" psql -h 127.0.0.1 -U postgres -d postgres -v ON_ERROR_STOP=1 -Atc 'SELECT 1' 2>/dev/null | grep -qx '1'; then
    pg_ready=1
    break
  fi
  sleep 1
done
if [[ "$pg_ready" != 1 ]]; then
  echo "PostgreSQL final TCP server did not become ready" >&2
  docker logs --tail 80 "$name" >&2
  exit 1
fi
echo "PASS: PostgreSQL final TCP listener ready"
path=$(node -e 'const x=require(process.argv[1]); if(!/^\/media\/story\/generated\/[a-f0-9-]+\.png$/.test(x.path))throw Error("bad path");process.stdout.write(x.path)' "$receipt")
sha=$(node -e 'const x=require(process.argv[1]);if(!/^[a-f0-9]{64}$/.test(x.sha256))throw Error("bad sha");process.stdout.write(x.sha256)' "$receipt")
docker exec "$name" psql -U postgres -v ON_ERROR_STOP=1 -c "CREATE TABLE media_reference(path text PRIMARY KEY, sha256 text NOT NULL); INSERT INTO media_reference VALUES ('$path','$sha');" >/dev/null
docker exec "$name" pg_dump -U postgres -d postgres -Fc > "$tmp/joint-media.dump"
docker exec "$name" createdb -U postgres restored
docker exec -i "$name" pg_restore -U postgres -d restored --exit-on-error --single-transaction < "$tmp/joint-media.dump"
expected="$path|$sha"
actual=$(docker exec "$name" psql -U postgres -d restored -At -c 'SELECT path,sha256 FROM media_reference')
[[ "$expected" == "$actual" ]]
# Compare restored DB reference to the already restored real S3 object, not merely a manifest.
node -r ts-node/register -e '
const {createGeneratedS3,parseS3Settings,generatedObjectKey}=require("./src/modules/studio/media/studio-generated-s3");
const {createHash}=require("node:crypto");const x=require(process.argv[1]);const store=createGeneratedS3({...parseS3Settings(process.env),bucket:x.bucket});
(async()=>{try{const b=await store.get(generatedObjectKey(x.path),12*1024*1024);if(!b||createHash("sha256").update(b).digest("hex")!==process.argv[2])throw Error("Restored object mismatch");console.log("PASS: joint PostgreSQL fixture dump/restore + restored Garage object reference")}finally{store.close()}})().catch(e=>{console.error(e);process.exitCode=1});
' "$receipt" "$sha"
