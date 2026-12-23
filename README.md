# Grocery Planner

A shared grocery planner for a household: plan menus from recipes and get one shopping list that stays in sync across phones.

The project is at the tooling stage: the repository skeleton exists, the apps do not yet.

## Prerequisites

- Node.js 26.13.1 (see `.nvmrc`)
- pnpm 11.29.1 (pinned by `packageManager`; recent pnpm versions switch to it automatically)

## Setup

```sh
pnpm install
```

This also installs the Git hooks through Lefthook.

## Commands

| Command             | Does                                                |
| ------------------- | --------------------------------------------------- |
| `pnpm format`       | Formats all files with Oxfmt                        |
| `pnpm format:check` | Checks formatting without changing files            |
| `pnpm lint`         | Runs Oxlint; `pnpm lint:fix` also fixes what it can |
| `pnpm typecheck`    | Type-checks every workspace                         |
| `pnpm test:unit`    | Runs the unit tests                                 |
| `pnpm knip`         | Finds unused files, exports and dependencies        |
| `pnpm verify`       | Format check, lint, type check, Knip and unit tests |

## Layout

- `apps/api`: Express API
- `apps/web`: React app
- `packages/shared`: Zod schemas and domain code used by both apps
- `e2e`: Playwright tests

## License

MIT
