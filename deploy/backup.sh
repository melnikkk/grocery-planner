#!/usr/bin/env bash
set -euo pipefail

deploy_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$deploy_dir"

set -a
# shellcheck disable=SC1091
source .env
set +a
[[ -f release.env ]] && export COMPOSE_ENV_FILES=.env,release.env

: "${BACKUP_REMOTE:?set BACKUP_REMOTE in .env}"
retention_days="${BACKUP_RETENTION_DAYS:-14}"
ping_url="${BACKUP_PING_URL:-}"

ping() {
  [[ -n "$ping_url" ]] || return 0
  curl --silent --show-error --fail --max-time 10 --retry 3 "${ping_url%/}$1" >/dev/null ||
    echo "warning: could not reach the ping address" >&2
}

work_dir="$(mktemp -d)"
finished=false
cleanup() {
  rm -rf "$work_dir"
  if [[ "$finished" != true ]]; then
    echo "backup failed" >&2
    ping /fail
  fi
}
trap cleanup EXIT

name="grocery-planner-$(date -u +%Y%m%dT%H%M%SZ).dump"
dump="$work_dir/$name"

docker compose exec -T postgres pg_dump --username grocery_planner --format custom grocery_planner >"$dump"
[[ -s "$dump" ]] || { echo "dump is empty" >&2; exit 1; }
docker compose exec -T postgres pg_restore --list <"$dump" >/dev/null

rclone copyto "$dump" "${BACKUP_REMOTE%/}/$name"

rclone delete "${BACKUP_REMOTE%/}" --min-age "${retention_days}d" \
  --include 'grocery-planner-????????T??????Z.dump'

finished=true
echo "backup uploaded: $name"
ping ""
