#!/usr/bin/env bash
set -euo pipefail

commit="${1:-}"
if [[ ! "$commit" =~ ^[0-9a-f]{40}$ ]]; then
  echo "usage: DEPLOY_SSH_HOST=<host> DEPLOY_DIR=<folder> deploy.sh <full 40-character commit SHA>" >&2
  exit 2
fi
: "${DEPLOY_SSH_HOST:?set DEPLOY_SSH_HOST to the SSH host of the Pi}"
: "${DEPLOY_DIR:?set DEPLOY_DIR to the folder on the Pi}"
if [[ ! "$DEPLOY_DIR" =~ ^/[A-Za-z0-9_./-]+$ ]]; then
  echo "DEPLOY_DIR must be an absolute path of letters, digits and _ . / -" >&2
  exit 2
fi

source_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

prepare_command="mkdir -p '$DEPLOY_DIR/systemd'"
run_command="cd '$DEPLOY_DIR' && chmod +x *.sh && \
  { flock --nonblock 9 || { echo 'another deployment is running' >&2; exit 1; }; \
    ./remote-deploy.sh '$commit'; } 9>.deploy.lock"

# shellcheck disable=SC2029 # the command is built on this side on purpose from validated values
ssh "$DEPLOY_SSH_HOST" "$prepare_command"
scp -q "$source_dir"/{compose.yaml,backup.sh,restore.sh,remote-deploy.sh} "$DEPLOY_SSH_HOST:$DEPLOY_DIR/"
scp -q "$source_dir"/systemd/* "$DEPLOY_SSH_HOST:$DEPLOY_DIR/systemd/"
# shellcheck disable=SC2029 # as above
ssh "$DEPLOY_SSH_HOST" "$run_command"
