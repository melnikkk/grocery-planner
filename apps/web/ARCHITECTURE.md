# Web app architecture

How `apps/web/src` is organised and which imports are allowed. `docs/TECH.md` explains the wider technical decisions.

## Layers

```text
src/
├── main.tsx            starts the app
├── app/                router, providers, layout, error screens
├── pages/              one file per screen, combines features
├── features/<name>/    one domain, such as members, recipes or list
│   ├── components/     the feature's React components
│   ├── api.ts          requests to the server
│   └── queries.ts      React Query hooks for reading and changing data
├── auth/               session, sign-in and sign-out
├── shared/             code that knows nothing about a feature
│   ├── api/            fetch client, query keys, live updates
│   ├── ui/             shadcn/ui and other shared components
│   └── hooks/          shared hooks
├── test-setup.ts       runs before every test file
└── test-support/       fakes and helpers for tests
```

Create a folder when a story first needs it. `features/` and `shared/hooks/` do not exist until then.

## Import rules

Imports only go down. A layer may use any layer below it:

```text
app → pages → features → auth → shared
```

1. **A feature does not import another feature.** When a screen needs several, a page combines them.
2. **Use `@/` to import from another folder** of `src`, or from another feature. Use relative paths inside the same layer or feature.
3. **Only tests import test code.** Tests may also import from any layer, so a test can stay next to the file it covers and still render a whole screen. Rule 2 still applies to them.

### When a feature needs another feature

First try to combine them in a page, passing data or components as props. If that does not work, for example when a recipe form needs a product picker, allow that one direction in `.oxlintrc.json`:

```json
"web-architecture/import-boundaries": ["error", { "featureImports": { "recipes": ["products"] } }]
```

Explain why in the pull request. Never allow both directions: if two features need each other, they are one feature or share something that belongs in `shared/`.

## Where does new code go?

| Code                                         | Place                          |
| -------------------------------------------- | ------------------------------ |
| A screen with its own address                | `pages/`, and `app/routes.tsx` |
| A component, request or hook for one domain  | `features/<name>/`             |
| The signed-in user, or signing in and out    | `auth/`                        |
| A component or hook with no domain knowledge | `shared/ui/`, `shared/hooks/`  |
| A query key that live updates refresh        | `shared/api/query-keys.ts`     |
| Something that wraps the whole app           | `app/`                         |
| A rule or schema that the API also needs     | `packages/shared`              |

Keep pages thin: they set the layout and connect features, without requests or business rules. Do not move code to `shared/` because it might be reused, only when a second place needs it.

## Data

- React Query holds server data. The URL and component state hold the rest, and there is no global state library.
- `shared/api/live-updates.tsx` receives server events and refetches the matching queries. A query updates live only if its key matches the one in `shared/api/query-keys.ts`.
- `SessionGate` renders the app only for a member of a household. Below it, `useSession` always returns the member's data.

## How the rules are enforced

`lint/architecture.ts` is a small Oxlint plugin, run by `pnpm lint`, the pre-commit hook and CI. Its tests are in `lint/__tests__`.

| Rule                                 | Reports                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `web-architecture/file-location`     | Unknown top-level folders, loose files in `src` or `features`, components outside `components/`   |
| `web-architecture/import-boundaries` | Upward imports, imports between features, relative paths to another folder, test code in app code |

The built-in `no-restricted-imports` was not used because it only compares import text. It cannot tell which feature `../api` belongs to, and every folder depth would need its own copy of the rules.

Oxlint's JavaScript plugins are still in alpha. When updating Oxlint, add a forbidden import and check that `pnpm lint` still fails. If the plugin stops working, `no-restricted-imports` is the fallback.

The rules do not check the names of files inside a feature or whether a page is thin. Check those in review.
