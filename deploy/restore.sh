#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 || ! -f "$1" ]]; then
  echo "usage: restore.sh <backup-file>" >&2
  exit 2
fi
backup_file="$1"

deploy_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$deploy_dir"
[[ -f release.env ]] && export COMPOSE_ENV_FILES=.env,release.env

psql_query() {
  docker compose exec -T postgres psql --username grocery_planner --dbname grocery_planner \
    --no-psqlrc --tuples-only --no-align --command "$1"
}

docker compose exec -T postgres pg_restore --list <"$backup_file" >/dev/null ||
  { echo "refusing: $backup_file is not a readable backup" >&2; exit 1; }

table_count="$(psql_query "select count(*) from information_schema.tables where table_schema not in ('pg_catalog', 'information_schema')")"
if [[ "$table_count" != "0" ]]; then
  echo "refusing: the database is not empty ($table_count tables). Restore only into an empty database." >&2
  exit 1
fi

docker compose exec -T postgres pg_restore --username grocery_planner --dbname grocery_planner \
  --exit-on-error --no-owner <"$backup_file"
echo "restored $backup_file"
