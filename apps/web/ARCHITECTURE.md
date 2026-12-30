# Web app architecture

How `apps/web/src` is organised and which imports are allowed. The [root guide](../../ARCHITECTURE.md) shows how the web app fits with the rest and lists the main decisions.

## Layers

```text
src/
├── main.tsx            starts the app
├── app/                router, providers, layout, error screens
├── pages/              one file per screen, combines features
├── features/<name>/    one domain, such as members, recipes or list
│   ├── api.ts          requests to the server
│   ├── queries.ts      React Query hooks for reading data
│   ├── mutations.ts    React Query hooks for changing data
│   ├── components/     components that put the sub-folders together
│   └── <sub-folder>/   everything for one thing a member does
├── auth/               session, sign-in and sign-out
├── shared/             code that knows nothing about a feature
│   ├── api/            fetch client, query keys, live updates
│   ├── ui/             shadcn/ui and other shared components
│   └── hooks/          shared hooks
├── test-setup.ts       runs before every test file
└── test-support/       fakes and helpers for tests
```

Create a folder when it is first needed.

## Inside a feature

Every feature has this shape, whatever its size:

- **Sub-folder:** one thing a member does, such as `adding`. It holds its components, hooks, rules and `__tests__`, with no other folders.
- **Feature root:** only `.ts` files that several sub-folders use. Shared components get their own sub-folder, such as `list/amount`.
- **`components/`:** only components that combine sub-folders or stand on their own. Sub-folders do not import from it.
- **`queries.ts`** only reads data, and **`mutations.ts`** only changes it.
- Sub-folders never import each other in both directions.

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
"web-architecture/import-boundaries": ["error", { "featureImports": { "list": ["restrictions"], "menus": ["restrictions"], "recipes": ["products"], "restrictions": ["products"] } }]
```

`recipes` may import `products`, because the recipe form searches and creates products. `restrictions` may too, because an allergy or dislike is added by picking a product. `list` and `menus` may import `restrictions`, because their rows and dialogs show food warnings.

Explain why in the pull request. Never allow both directions: if two features need each other, they are one feature or share something that belongs in `shared/`.

## Where does new code go?

| Code                                            | Place                                                   |
| ----------------------------------------------- | ------------------------------------------------------- |
| A screen with its own address                   | `pages/`, and `app/routes.tsx`                          |
| A component, hook or rule for one action        | `features/<name>/<sub-folder>/`                         |
| A request, or a hook that reads or changes data | `api.ts`, `queries.ts` or `mutations.ts` of the feature |
| The signed-in user, or signing in and out       | `auth/`                                                 |
| A component or hook with no domain knowledge    | `shared/ui/`, `shared/hooks/`                           |
| A query key that live updates refresh           | `shared/api/query-keys.ts`                              |
| Something that wraps the whole app              | `app/`                                                  |
| A rule or schema that the API also needs        | `packages/shared`                                       |

Keep pages thin: they set the layout and connect features, without requests or business rules. Do not move code to `shared/` because it might be reused, only when a second place needs it.

## Data

- React Query holds server data. The URL and component state hold the rest, and there is no global state library.
- `shared/api/live-updates.tsx` receives server events and refetches the matching queries. A query updates live only if its key matches the one in `shared/api/query-keys.ts`.
- `SessionGate` renders the app only for a member of a household. Below it, `useSession` always returns the member's data.
- Warnings about allergies and dislikes are worked out in the browser: recipes and dishes carry the IDs of their products, and one request brings everyone's restrictions. If that request fails, the page says so, because a missing warning would look like safe food.

### Staying connected

- On every connect, the active queries are refetched, because events may have been missed.
- If nothing arrives for 35 seconds, or the connection closes, it reconnects with growing delays of up to 10 seconds. It also reconnects when the app returns to the foreground or the phone is online again.
- After a second without a connection, a small "Reconnecting…" notice appears. A lost session shows the sign-in screen.

### Changes that show at once

Ticks, "Already at home", moves, portions and days show before they are saved. Forms wait for the server and keep the input if saving fails.

For list lines, `use-line-changes.ts` and `line-changes.ts` in `features/list` do this without changing the cache first:

1. The saved lines are shown with the unsaved changes laid over them. Each change is a mutation. A later change of the same sort on the same line replaces it, and a tick and a move do not replace each other.
2. Changes to one line are sent in order, with a React Query `scope`. A request is given up after 5 seconds.
3. After a failure, the saved line shows again with "Not saved" and a retry. There is nothing to roll back, so a failure can never undo a newer change. A move to a store that was deleted can only be dismissed.
4. After a success, running list queries are cancelled, the answer is written to the cache and the list is refetched, so a line never flickers back.

A request that timed out may still have been saved. The refetch then shows it and clears the message.

## Screens

- An action on one thing opens in a bottom sheet, with deleting at the end. A row opens its page, and its dots button opens its actions.
- The main button floats above the tabs, in the same place on every screen.
- The store filter is in the URL, so it is personal and survives a refresh. The last list used and the theme are saved on the device.
- Save and Cancel go back to the page that editing was opened from.
- Dialogs use the native `<dialog>` element in `shared/ui/dialog.tsx`, because shadcn/ui's dialogs inject a `<style>` element that the content security policy blocks.
- Use shadcn/ui for standard elements and add a component when it is first needed. Do not add another component or styling library.

## Colors and theme

`src/index.css` defines the Basil theme: shadcn/ui's color variables with our own values. Components use these variables, never a fixed color, and each has one job in both themes:

| Variable      | For                                                                  |
| ------------- | -------------------------------------------------------------------- |
| `primary`     | The one main button of a screen, ticks, progress and the current tab |
| `accent`      | What is selected, with a `primary` outline                           |
| `input`       | The outline of fields and other controls                             |
| `border`      | Lines between rows                                                   |
| `destructive` | Errors, deleting and allergies, always with words or an icon         |
| `warning`     | What needs attention, such as "No store"                             |

- The theme is the `dark` class on the root element, set by `app/theme-provider.tsx`. `public/theme.js` sets it before the first paint; a test checks that both read the saved choice in the same way. `next-themes` was not used, because its inline script is blocked by the content security policy.
- The color variables fade between the themes. Elements have no color transition of their own, which would lag behind.
- The timing of the fridge switch is in both `light-delays.ts` and `fridge.css`, which must match.
- A test checks the contrast of the color pairs in use.

## How the rules are enforced

`lint/architecture.ts` holds the rules, and `lint/__tests__` tests them. The [root guide](../../ARCHITECTURE.md#how-the-rules-are-enforced) explains how they run.

| Rule                                 | Reports                                                                                                |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `web-architecture/file-location`     | Unknown top-level folders, loose files in `src` or `features`, components directly in a feature's root |
| `web-architecture/import-boundaries` | Upward imports, imports between features, relative paths to another folder, test code in app code      |

Oxlint's `react/no-multi-comp` also allows only one React component per file, tests included. Give a second component, or props that several components share, their own file. A helper component for one test goes next to it in `__tests__/`, and one for several tests goes in `test-support/`.

The built-in `no-restricted-imports` was not used because it only compares import text. It cannot tell which feature `../api` belongs to, and every folder depth would need its own copy of the rules.

The rules do not check the names of files inside a feature or whether a page is thin, nor the imports between the sub-folders of a feature. Check those in review.
