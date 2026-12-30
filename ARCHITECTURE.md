# Architecture

Start here. This page explains how the parts fit together and where to read more. [PRODUCT.md](PRODUCT.md) describes what the app does.

## Read next

| You are changing                    | Read                                                               |
| ----------------------------------- | ------------------------------------------------------------------ |
| The API: routes, services, database | [apps/api/ARCHITECTURE.md](apps/api/ARCHITECTURE.md)               |
| The web app: pages, features, UI    | [apps/web/ARCHITECTURE.md](apps/web/ARCHITECTURE.md)               |
| Schemas, units, list calculation    | [packages/shared/ARCHITECTURE.md](packages/shared/ARCHITECTURE.md) |
| Deployment, backups or releases     | [deploy/README.md](deploy/README.md)                               |
| What the app does                   | [PRODUCT.md](PRODUCT.md)                                           |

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

In production one Express process serves the API and the built web app from one address, so the browser never makes a cross-origin request. It runs in Docker on a Raspberry Pi, next to PostgreSQL, and is reached through Tailscale Funnel. In development, Vite forwards `/api` to Express to give the same single address.

## Main decisions

| Area            | Decision                                                                     | Rejected, and why                                                                                                                    |
| --------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| App type        | Web app, installable from the browser                                        | Native: two builds and store releases for no needed feature                                                                          |
| Offline         | Web app manifest only, no service worker                                     | Caching service worker: offline use is out of scope, and stale versions are hard to debug                                            |
| Live updates    | Server-sent events that say "this changed", after which the client refetches | Polling: constant requests. WebSockets: two-way traffic is not needed                                                                |
| Saving          | Ticks and other quick changes show at once and fall back if they fail        | Waiting for the server: feels slow in a shop                                                                                         |
| Conflicts       | Requests set explicit values, and the last write wins                        | CRDTs or merging: too complex for these edits                                                                                        |
| Sign-in         | Better Auth with Google only; users and sessions are in our database         | Clerk: production needs a domain we own. Hand-written: more code to secure                                                           |
| API             | REST with shared Zod schemas                                                 | tRPC: less code, but harder to check with curl                                                                                       |
| UI              | Tailwind CSS with shadcn/ui                                                  | MUI: heavier and harder to restyle. Only custom components: more to build and make accessible                                        |
| Tests           | A real PostgreSQL database                                                   | Mocks or SQLite: constraints and locking are part of the behavior                                                                    |
| Lint and format | Oxlint and Oxfmt                                                             | ESLint and Prettier: slower, with more packages                                                                                      |
| Hosting         | Raspberry Pi with Tailscale Funnel                                           | Railway: costs money each month, kept as the fallback. Cloudflare Tunnel: needs a domain. Open router ports: expose the home network |

Production-ready here means secure, tested, observable and recoverable. It is not a reason to add services: there is no Redis, message queue, background job, staging server or metrics stack, and none is planned.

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

## Requirements to keep

- A saved change reaches another connected phone within 5 seconds.
- Current iOS Safari and Android Chrome work from 360 px wide, with tap targets of at least 44 px.
- Controls have labels and work with a keyboard, and status is never shown by color alone. The end-to-end tests run axe on the main screens.
- Logs contain no emails, names, tokens or list contents.

## Tests

| Level                   | Covers                                                            | Where                        |
| ----------------------- | ----------------------------------------------------------------- | ---------------------------- |
| Unit (Vitest)           | Units, packs, list calculation, components and screens            | `__tests__` next to the code |
| API (Vitest, Supertest) | Every route against PostgreSQL, also from another household       | `apps/api/test/api`          |
| End to end (Playwright) | Main flows at phone size, with two sessions for shopping together | `e2e/tests`                  |

Tests sign in with `AUTH_MODE=test`, which adds email and password for seeded users and then uses real sessions and cookies. Automated tests replace Google with a stand-in, so check real Google sign-in by hand before a release that touches authentication.

## Tooling

- Versions are pinned exactly. TypeScript must be a version that `oxlint-tsgolint` supports. Dependabot updates Oxfmt in a pull request of its own, because a new version can reformat many files.
- Lefthook formats and lints staged files on commit, checks the commit message, and runs the type check, unit tests and Knip on push. CI runs everything again, because hooks can be skipped.
- Pull request checks need no secrets, so they are safe for forks. GitHub holds no credentials for the Raspberry Pi: deploying is started by hand.

## How the rules are enforced

Each app has an Oxlint plugin in its `lint/architecture.ts`, run by `pnpm lint`, the pre-commit hook and CI. Both use `lint/architecture-plugin.ts`, which connects the rules to Oxlint. Each app's guide lists what its rules report.

Oxlint's JavaScript plugins are still in alpha. When updating Oxlint, add a forbidden import and check that `pnpm lint` still fails.

If a rule gets in the way, first check whether the code is in the right layer. If the rule is wrong, change the rule, its test and the guide in the same pull request. Do not disable it in a file.
