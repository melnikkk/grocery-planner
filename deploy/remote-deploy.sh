#!/usr/bin/env bash
set -euo pipefail

commit="${1:?usage: remote-deploy.sh <full-commit-sha>}"
health_timeout_seconds="${HEALTH_TIMEOUT_SECONDS:-90}"

cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[[ -f .env ]] || { echo "missing .env in $PWD, see .env.example" >&2; exit 1; }

previous="none"
if [[ -f release.env ]]; then
  previous="$(sed -n 's/^APP_TAG=//p' release.env)"
fi
echo "running before this deploy: $previous"

export COMPOSE_ENV_FILES=.env,release.env.next

echo "APP_TAG=$commit" >release.env.next
trap 'rm -f release.env.next' EXIT

docker compose up --detach --wait postgres
if [[ "$previous" == "none" ]]; then
  echo "first deploy: no backup to take yet"
else
  ./backup.sh
fi

docker compose pull app
docker compose run --rm --no-deps app node apps/api/dist/scripts/migrate.js
mv release.env.next release.env
export COMPOSE_ENV_FILES=.env,release.env

if ! docker compose up --detach --no-deps --wait --wait-timeout "$health_timeout_seconds" app; then
  echo "ERROR: $commit did not become healthy within ${health_timeout_seconds}s. Last log lines:" >&2
  docker compose logs --tail 30 app >&2 || true
  echo "The unhealthy release is still installed. To go back, deploy the previous commit: $previous" >&2
  exit 1
fi
echo "deployed $commit (was $previous)"
