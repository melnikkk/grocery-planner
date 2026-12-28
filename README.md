# Grocery Planner

[![CI](https://github.com/melnikkk/grocery-planner/actions/workflows/ci.yml/badge.svg)](https://github.com/melnikkk/grocery-planner/actions/workflows/ci.yml)

A shared grocery planner for a household: plan menus from recipes and get one shopping list that stays in sync across phones.

The project is at an early stage: members can sign in, manage who belongs to their household, define the stores they visit and the products they buy, manage their recipes, plan menus from them, see the shopping list of each menu, add extras to it, adjust it, keep it up to date while the menu changes, tick off what they take while shopping in parallel, move what a store has run out of to another one and record who is allergic to or dislikes what, which menus and shopping lists then warn about. The other features come story by story.

## Prerequisites

- Node.js 26.15.1 (see `.nvmrc`)
- pnpm 11.29.1 (pinned by `packageManager`; recent pnpm versions switch to it automatically)
- Docker with Compose, for the local PostgreSQL

## Setup

```sh
pnpm install
```

This also installs the Git hooks through Lefthook.

## Run it

```sh
pnpm dev
```

On a fresh clone this creates `.env` from `.env.example`, starts PostgreSQL (port 5433, local only), applies migrations, creates two example households (`pnpm db:seed`), runs the API on http://localhost:3001 and the web app on http://localhost:5173, which forwards `/api` to the API. If you already have a `.env` from an earlier version, add the variables that are new in `.env.example`; the API names the missing ones when it refuses to start. Open http://localhost:5173 and choose **Continue as demo user**: no Google account is needed. Check the API with `curl http://localhost:3001/api/health`. Ctrl+C stops both; the database container keeps running (`docker compose -f compose.dev.yaml down` stops it, add `-v` to delete its data).

The API tests use a separate database, `grocery_planner_test`, which is created and migrated automatically. Set `TEST_DATABASE_URL` to use another PostgreSQL server, for example in CI.

## End-to-end tests

```sh
pnpm --filter @grocery-planner/e2e exec playwright install chromium webkit   # once
pnpm e2e
```

`pnpm e2e` builds the app, starts PostgreSQL, recreates and seeds the database `grocery_planner_e2e`, serves the production build on http://127.0.0.1:3101 with `AUTH_MODE=test`, runs Playwright at phone size (Chromium as a Pixel, WebKit as an iPhone) and stops the server. No `.env` or Google account is needed. Set `E2E_DATABASE_URL` to use another PostgreSQL server (as CI does); the database is dropped and recreated on every run, so the command refuses a name that does not end in `_e2e`. Extra arguments go to Playwright, for example `pnpm e2e --project=chromium-pixel`. Failed tests keep a trace: open it with `pnpm --filter @grocery-planner/e2e exec playwright show-trace <trace.zip>` from `e2e/test-results`. The server log is `e2e/server.log`.

## Signing in

Only members of a household can sign in, and only with Google. `AUTH_MODE` in `.env` selects the mode:

- `test` (the default in `.env.example`): also allows email and password sign-in for the seeded users and shows **Continue as demo user**. The API then listens on 127.0.0.1 only and refuses to start when `NODE_ENV=production`.
- `google`: Google only. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. In Google Cloud create an OAuth client that requests only email and profile, with the redirect address `<APP_ORIGIN>/api/auth/callback/google` (for local use `http://localhost:5173/api/auth/callback/google`). Google sign-in can also be added in `test` mode by setting both variables.

`APP_ORIGIN` is the address people open in the browser; it is the only trusted origin and decides whether cookies are `Secure` (https). `BETTER_AUTH_SECRET` must be a random value of at least 32 characters, different in each environment (`openssl rand -base64 48`); production refuses the example value.

Create the first household, its first member and its [starter products](docs/STARTER_PRODUCTS.md) with:

```sh
pnpm household:create --name "Our home" --email "someone@example.com" --time-zone "Europe/Berlin"
```

A household created before starter products existed can get them by the email of any member. Names it already has are skipped. Every run also brings back starter products the household deleted:

```sh
pnpm household:add-starter-products --email "someone@example.com"
```

From a production build run `node apps/api/dist/scripts/create-household.js` or `add-starter-products.js` with the same options and `DATABASE_URL` set. People are matched by the verified Google email, so add the address they sign in with.

Sign-in attempts are limited per address (20 per 15 minutes) and writes per signed-in user (120 per minute). `SIGN_IN_RATE_LIMIT_MAX` and `WRITE_RATE_LIMIT_MAX` change the limits, for example for end-to-end tests.

## Live updates

`GET /api/events` is a server-sent events stream per open app (at most 10 per user). The event bus is in memory, so run exactly one API process.

## Production build

```sh
pnpm build
```

This bundles the API into `apps/api/dist` and the web app into `apps/web/dist`. Start it with plain `node apps/api/dist/index.js` and set `NODE_ENV`, `PORT`, `DATABASE_URL`, `APP_ORIGIN`, `BETTER_AUTH_SECRET`, `AUTH_MODE=google`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. With `NODE_ENV=production` the API also serves the web app from `apps/web/dist`; set `WEB_DIST_DIR` to serve it from another directory. Apply migrations first with `node apps/api/dist/scripts/migrate.js`; it needs the `apps/api/drizzle` folder next to `dist`, and neither drizzle-kit nor dev dependencies.

## Deploying

The `Dockerfile` builds the production image and `deploy/` holds the Compose file, deploy and backup scripts. See [deploy/README.md](deploy/README.md). Set `TRUSTED_PROXY_ADDRESS` to the one proxy address whose `X-Forwarded-For` header the sign-in limit may trust; it is off by default.

## Commands

| Command                               | Does                                                                |
| ------------------------------------- | ------------------------------------------------------------------- |
| `pnpm dev`                            | Starts PostgreSQL, applies migrations, runs API and web             |
| `pnpm build`                          | Bundles the API and the web app for production                      |
| `pnpm db:generate`                    | Generates a migration from the Drizzle schema                       |
| `pnpm db:migrate`                     | Applies migrations to the database in `.env`                        |
| `pnpm db:seed`                        | Creates two example households with demo users (development only)   |
| `pnpm household:create`               | Creates a household, its first member and its starter products      |
| `pnpm household:add-starter-products` | Adds the missing starter products to an existing household          |
| `pnpm format`                         | Formats all files with Oxfmt                                        |
| `pnpm format:check`                   | Checks formatting without changing files                            |
| `pnpm lint`                           | Runs Oxlint; `pnpm lint:fix` also fixes what it can                 |
| `pnpm typecheck`                      | Type-checks every workspace                                         |
| `pnpm test:unit`                      | Runs the unit tests (no database needed)                            |
| `pnpm test:api`                       | Runs the API tests against PostgreSQL                               |
| `pnpm knip`                           | Finds unused files, exports and dependencies                        |
| `pnpm e2e`                            | Builds the app and runs the Playwright tests on a separate database |
| `pnpm verify`                         | Format check, lint, type check, Knip, unit and API tests            |

## Layout

[ARCHITECTURE.md](ARCHITECTURE.md) explains how the parts fit together and links to the guide for each app.

- `apps/api`: Express API
- `apps/web`: React app
- `packages/shared`: Zod schemas and domain code used by both apps
- `e2e`: Playwright tests

## License

MIT
