# Grocery Planner

A shared grocery planner for a household: plan menus from recipes and get one shopping list that stays in sync across phones.

The project is at the base stage: the API, the database and an empty web app with three tabs exist; the features come story by story.

## Prerequisites

- Node.js 26.13.1 (see `.nvmrc`)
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

On a fresh clone this creates `.env` from `.env.example`, starts PostgreSQL (port 5433, local only), applies migrations, runs the API on http://localhost:3001 and the web app on http://localhost:5173, which forwards `/api` to the API. Open http://localhost:5173. Check the API with `curl http://localhost:3001/api/health`. Ctrl+C stops both; the database container keeps running (`docker compose -f compose.dev.yaml down` stops it, add `-v` to delete its data).

The API tests use a separate database, `grocery_planner_test`, which is created and migrated automatically. Set `TEST_DATABASE_URL` to use another PostgreSQL server, for example in CI.

## Production build

```sh
pnpm build
```

This bundles the API into `apps/api/dist` and the web app into `apps/web/dist`. Start it with plain `node apps/api/dist/index.js` and set `NODE_ENV`, `PORT` and `DATABASE_URL`. With `NODE_ENV=production` the API also serves the web app from `apps/web/dist`; set `WEB_DIST_DIR` to serve it from another directory. Apply migrations first with `node apps/api/dist/scripts/migrate.js`; it needs the `apps/api/drizzle` folder next to `dist`, and neither drizzle-kit nor dev dependencies.

## Commands

| Command             | Does                                                     |
| ------------------- | -------------------------------------------------------- |
| `pnpm dev`          | Starts PostgreSQL, applies migrations, runs API and web  |
| `pnpm build`        | Bundles the API and the web app for production           |
| `pnpm db:generate`  | Generates a migration from the Drizzle schema            |
| `pnpm db:migrate`   | Applies migrations to the database in `.env`             |
| `pnpm format`       | Formats all files with Oxfmt                             |
| `pnpm format:check` | Checks formatting without changing files                 |
| `pnpm lint`         | Runs Oxlint; `pnpm lint:fix` also fixes what it can      |
| `pnpm typecheck`    | Type-checks every workspace                              |
| `pnpm test:unit`    | Runs the unit tests (no database needed)                 |
| `pnpm test:api`     | Runs the API tests against PostgreSQL                    |
| `pnpm knip`         | Finds unused files, exports and dependencies             |
| `pnpm verify`       | Format check, lint, type check, Knip, unit and API tests |

## Layout

- `apps/api`: Express API
- `apps/web`: React app
- `packages/shared`: Zod schemas and domain code used by both apps
- `e2e`: Playwright tests

## License

MIT
