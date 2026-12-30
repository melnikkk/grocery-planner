# Deploying to a Raspberry Pi

The app runs as two containers (`app`, `postgres`) from `compose.yaml`. Tailscale runs on the Pi itself and Funnel forwards the public address to `127.0.0.1:3001`. Nothing else is exposed. Replace every `<placeholder>` below with your own value; none of them belongs in the repository.

## Before the first setup

- Choose the final machine and tailnet names first. They make up the public address, and changing it means that everyone installs the app and signs in again.
- Anyone on the internet can reach the Funnel address, so sign-in is the only protection. Never put anything else behind Funnel, and never write the address in the repository.
- In Google Cloud, create an OAuth client that requests only email and profile, with the redirect address `https://<your Funnel address>/api/auth/callback/google`. If Google does not let you publish it with a `ts.net` address, keep it in testing mode and add each member as a test user.
- Keep the address, the details of the Pi and the backup location in a private note, and secrets in a password manager.

## First setup

1. Install a 64-bit OS, Docker with Compose, [rclone](https://rclone.org) and Tailscale. Keep the Docker data folder (`/var/lib/docker`) on an SSD.
2. Make sure Docker starts on boot (`sudo systemctl enable docker`). Containers use `restart: unless-stopped`, so they return after a power cut. Turn on Funnel as a persistent setting so it also returns (`tailscale funnel --bg 3001`, then check it after a reboot).
3. Create the folder `/opt/grocery-planner` on the Pi, owned by the user that deploys. That user must be in the `docker` group.
4. Copy `deploy/.env.example` to `/opt/grocery-planner/.env` on the Pi and fill it in (`chmod 600`). Generate secrets with `openssl rand -hex 32`. Keep `TRUSTED_PROXY_ADDRESS=172.30.0.1`: it is the gateway of the fixed Docker network in `compose.yaml`, and the app then uses the client address that Funnel forwards in `X-Forwarded-For`.
5. Configure an rclone remote on the Pi for the backups (`rclone config`, as the user that deploys, because deployments and the nightly job both run as that user) and put its name and folder in `BACKUP_REMOTE`. Check it: `rclone lsf <remote>:<folder>`.
6. Create a check at an external service such as healthchecks.io with a nightly schedule and a grace period of a few hours, and put its address in `BACKUP_PING_URL`. It emails you when the backup does not report in or reports `/fail`.
7. Deploy once (next section), then install the backup timer:

```sh
sudo cp /opt/grocery-planner/systemd/grocery-planner-backup@.* /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now "grocery-planner-backup@$USER.timer"
```

The timer runs at 03:30 and, because of `Persistent=true`, runs once after boot if the Pi was off at that time. If you use another folder, change the path in the `.service` file.

## Deploy

CI pushes `ghcr.io/melnikkk/grocery-planner:<full commit SHA>` for every commit on `master`. From your own machine, with the package visible to the Pi (public, or `docker login ghcr.io` on the Pi):

```sh
export DEPLOY_SSH_HOST=<ssh host of the Pi>
export DEPLOY_DIR=/opt/grocery-planner
deploy/deploy.sh <full 40-character commit SHA>
```

The script copies `compose.yaml` and the scripts, takes a backup (skipped on the first deploy), pulls the image, applies migrations in a one-off container, restarts the app and waits up to 90 seconds for it to be healthy. If it is not, the last 30 log lines are printed and the command fails. Only one deployment can run at a time. It prints which commit was running before. The running commit is stored on the Pi in `release.env`.

## Roll back

Deploy the previous commit with the same command. Migrations must keep working with the previous version, so a migration never removes something the previous release still uses. A rollback also takes a backup first.

## Backups

`backup.sh` dumps the database in custom format, checks the dump with `pg_restore --list`, uploads it to `BACKUP_REMOTE` as `grocery-planner-<UTC timestamp>.dump`, and only after a successful upload deletes files older than 14 days that match that name pattern. Any failure exits non-zero and pings `<BACKUP_PING_URL>/fail`; success pings `BACKUP_PING_URL`. Run one by hand with `/opt/grocery-planner/backup.sh`; read the timer's output with `journalctl -u "grocery-planner-backup@$USER"`.

## Restore

`restore.sh` restores only into an empty database and refuses otherwise. To restore after losing the database, or to rehearse on a spare machine (copy `.env` and `release.env` there first):

```sh
cd /opt/grocery-planner
export COMPOSE_ENV_FILES=.env,release.env
docker compose down --volumes          # DELETES the current database
docker compose up --detach --wait postgres
rclone copyto <remote>:<folder>/<file>.dump /tmp/restore.dump
./restore.sh /tmp/restore.dump
deploy/deploy.sh <commit>              # from your machine: starts the app again
```

Then check the data in the app. Rehearse this before the first real trip.

## Rotate secrets

Edit `.env` on the Pi, then restart: `docker compose up --detach --force-recreate app` (with `COMPOSE_ENV_FILES=.env,release.env`).

- `BETTER_AUTH_SECRET`: everyone is signed out.
- `GOOGLE_CLIENT_SECRET`: create the new secret in Google Cloud first, then update `.env`.
- `POSTGRES_PASSWORD`: change it in the database first (`docker compose exec postgres psql -U grocery_planner -c "alter user grocery_planner password '<new>'"`), then in `.env`, then restart the app.

## Create the household

```sh
cd /opt/grocery-planner
export COMPOSE_ENV_FILES=.env,release.env
docker compose run --rm --no-deps app node apps/api/dist/scripts/create-household.js \
  --name "<household name>" --email "<google email of the first member>" --time-zone "<Area/City>"
```

A household created before starter products existed can get them. Names it already has are skipped. Every run also brings back starter products the household deleted:

```sh
docker compose run --rm --no-deps app node apps/api/dist/scripts/add-starter-products.js \
  --email "<google email of any member>"
```

## Monitor `/api/health`

Use an external uptime monitor (for example UptimeRobot or healthchecks.io) on `https://<your Funnel address>/api/health`: check every 5 minutes, alert by email on any non-200 answer, and add a second recipient so one mailbox is not a single point of failure. Test it once by stopping the app (`docker compose stop app`) and wait for the email. Do not put the address in the repository.

## Check that the real client address arrives

Make several wrong sign-in attempts from your phone on mobile data and from another network. Each network must be counted separately (the limit is 20 per 15 minutes): a block on one must not block the other.

## Move to a hosted server

An outage at home makes the list unavailable. If that happens too often, Railway is the fallback: build the same image for its architecture, restore the latest backup there, and set the new address in `APP_ORIGIN` and in the Google client. The code does not change, but the address does, so everyone signs in and installs the app again. Buying a domain first avoids that.
