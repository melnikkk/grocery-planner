# Architecture

Start here. This page explains how the parts fit together and where to read more. `docs/TECH.md` records the decisions and the reasons behind them.

## Read next

| You are changing                    | Read                                                 |
| ----------------------------------- | ---------------------------------------------------- |
| The API: routes, services, database | [apps/api/ARCHITECTURE.md](apps/api/ARCHITECTURE.md) |
| The web app: pages, features, UI    | [apps/web/ARCHITECTURE.md](apps/web/ARCHITECTURE.md) |
| A technical decision                | [docs/TECH.md](docs/TECH.md)                         |
| Deployment, backups or releases     | [deploy/README.md](deploy/README.md)                 |

## The parts

```text
apps/web ──HTTP and live updates──> apps/api ──> PostgreSQL
    └────────> packages/shared <────────┘
```

| Folder            | Holds                                                                |
| ----------------- | -------------------------------------------------------------------- |
| `apps/api`        | Express server: the API, sign-in, live updates and the built web app |
| `apps/web`        | React app                                                            |
| `packages/shared` | Zod schemas for requests and responses, and pure domain rules        |
| `e2e`             | Playwright tests against the built app                               |
| `lint`            | The Oxlint wiring shared by both architecture plugins                |
| `deploy`          | Compose file and scripts for the Raspberry Pi                        |
| `scripts`         | Development tooling                                                  |

- The apps never import each other. They share code only through `packages/shared`.
- `packages/shared` imports neither app. Its domain rules use no database, HTTP, React or current time.

## One change, end to end

1. A page in the web app calls a feature's mutation hook, which sends a request.
2. The API checks the session and membership, then a route validates the request with a shared schema and calls a service.
3. The service changes the data in one transaction that locks the household.
4. After the commit, the API sends a "this changed" event to the household's open apps.
5. Each app refetches the queries that match the event.

## The same ideas in both apps

- Code is grouped by feature, with the same feature names in both apps.
- Imports only go down through the layers.
- A feature does not import another feature unless `.oxlintrc.json` lists that direction.

| App | Layers, top to bottom                                                     |
| --- | ------------------------------------------------------------------------- |
| API | `app.ts`, `index.ts`, `scripts` → `features` → `auth` → `db` → `platform` |
| Web | `app` → `pages` → `features` → `auth` → `shared`                          |

## How the rules are enforced

Each app has an Oxlint plugin in its `lint/architecture.ts`, run by `pnpm lint`, the pre-commit hook and CI. Both use `lint/architecture-plugin.ts`, which connects the rules to Oxlint. Each app's guide lists what its rules report.

Oxlint's JavaScript plugins are still in alpha. When updating Oxlint, add a forbidden import and check that `pnpm lint` still fails.

If a rule gets in the way, first check whether the code is in the right layer. If the rule is wrong, change the rule, its test and the guide in the same pull request. Do not disable it in a file.
