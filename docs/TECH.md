# Grocery Planner: Technical Vision

Status: draft v0.7, 2026-12-26. Based on `PRODUCT.md` v1.2 and `USER_STORIES.md` v0.4.

`PRODUCT.md` explains why, `USER_STORIES.md` defines what, and this document defines how. If they conflict, stop and ask.

## 1. Summary

The app must be production ready: secure, tested, observable and recoverable. This applies to the quality of what we build and is not a reason to add features or services.

One Express server serves the API and the built React app from the same address. It uses one PostgreSQL database and pushes live updates over SSE. Everything runs in Docker on a Raspberry Pi, reachable through Tailscale Funnel.

```text
Phone (React PWA) ──HTTPS──> Tailscale Funnel ──> Raspberry Pi
      │                                            ├─ app: Express (API, sign-in, SSE, static files)
      └──sign-in──> Google <──verify, profile──────┤
                                                   └─ postgres
```

### Main decisions

| Area          | Decision                                                                  | Rejected, and why                                                                               |
| ------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| App type      | Web app, installable from the browser                                     | Native: two builds and store releases for no needed feature                                     |
| Offline       | Manifest only, no service worker                                          | Caching service worker: offline is out of scope and stale versions are hard to debug            |
| Live updates  | SSE that says "this changed"; the client then refetches                   | Polling: simpler, but constant requests. WebSockets: two-way traffic is not needed              |
| Saving        | Optimistic updates with rollback                                          | Waiting for the server: feels slow in a shop                                                    |
| Conflicts     | Set explicit values, last write wins                                      | CRDTs or merging: too complex for these edits                                                   |
| Sign-in       | Better Auth, Google only; users and sessions live in our database         | Clerk: production needs a domain we own. Hand-written authentication: more code to secure       |
| UI            | Tailwind CSS with shadcn/ui components                                    | MUI: heavier and harder to restyle. Custom components only: more to build and make accessible   |
| API           | REST with shared Zod schemas                                              | tRPC: less code, but harder to check with curl                                                  |
| Hosting       | Raspberry Pi first                                                        | Railway: about $5/month, kept as the fallback                                                   |
| Remote access | Tailscale Funnel: free public HTTPS address, nothing to install on phones | Cloudflare Tunnel: a stable address needs a domain. Open router ports: exposes the home network |

## 2. Story decisions behind this design

These were agreed during the technical discussion and are included in `USER_STORIES.md` v0.4.

| Story            | Decision                                                                                                                                                                                                             |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| US-01            | A member must have an email, which is how they are added. They are listed before their first sign-in. Their name comes from Google at first sign-in; until then the email is shown.                                  |
| US-06.8, US-08.1 | Every menu has a list from the start. There is no "create list" step and a dish is not required, so a list may contain only extras.                                                                                  |
| US-10.7          | A tick shows immediately. If saving fails or takes over 5 seconds, it reverts and the line shows "Not saved" with a retry.                                                                                           |
| US-12.1          | A list is frozen once its menu's end date has passed: menu, recipe and product changes no longer recalculate it. Ticks and manual edits still work. Moving the end date to today or later recalculates it.           |
| US-13            | A "buy often" mark on products replaces a table of regular items: an extra can already be a product, so a second list of names would only repeat it.                                                                 |
| US-15.1          | People who do not use the app, such as a child, are stored separately from members because they have no email.                                                                                                       |
| US-15.6          | One refusal names everything that keeps a product from being deleted: the recipes and the people with an allergy or dislike.                                                                                         |
| US-18.2          | A line that holds an extra of a product without a usual store, not bought fresh, keeps the group chosen in the add field, or the one viewed when it was added from "buy often".                                      |
| US-18.9          | Extras belong to their line and are never redistributed between lines.                                                                                                                                               |
| US-18.11         | Saving a one-off item gives the new product the store the item is in.                                                                                                                                                |
| US-18.14         | Deleting a product leaves its extras as one-off items, because blocking the deletion would let an old list stop people tidying up. An extra marked "at home" becomes taken then, as one-off items cannot be at home. |

Related rules, also in the stories:

- **Product changes** (name, store, pack size, brand note, "buy fresh") update current lists, not frozen ones.
- **Deleting a product** is blocked only by recipes that are not deleted, and by restrictions.
- **One open line per product.** Unticking a line merges it with that product's other open line. The unticked line keeps its own edits and move.
- **Taken lines remember what was bought** (section 6), so lowering and raising a need never asks for it twice.

## 3. Tech stack

Pin exact versions when scaffolding, using the current stable release unless a major is stated.

| Area       | Choice                                                                 |
| ---------- | ---------------------------------------------------------------------- |
| Language   | TypeScript, `strict`, no `any`                                         |
| Runtime    | Node.js LTS                                                            |
| Monorepo   | pnpm workspaces, without Turborepo                                     |
| Validation | Zod, for requests, responses, forms and environment variables          |
| Frontend   | React, Vite, React Router, TanStack React Query v5                     |
| Forms      | React Hook Form with the shared Zod schemas                            |
| UI         | Tailwind CSS and shadcn/ui                                             |
| Backend    | Express 5, Better Auth with its Drizzle adapter, Pino for logs         |
| Database   | PostgreSQL, same major version everywhere; Drizzle ORM and drizzle-kit |
| Tests      | Vitest, Supertest, Playwright                                          |
| Linting    | Oxlint with type-aware rules (`oxlint-tsgolint`)                       |
| Formatting | Oxfmt, including Tailwind class sorting                                |
| Git hooks  | Lefthook                                                               |
| Dead code  | Knip                                                                   |

**Tool configuration:** `.oxlintrc.json`, `.oxfmtrc.json` and `lefthook.yml` are already in the repository root. Keep their rules. File names use kebab-case, including React components, which matches the files shadcn/ui generates.

**Why these tools:** Oxlint and Oxfmt replace ESLint and Prettier because they are much faster and need fewer packages. Oxfmt was still in beta when last checked, so pin its exact version and update it in a separate pull request. If it causes problems, Prettier is the fallback, as its output is nearly the same. Lefthook replaces Husky with lint-staged: one tool and one config file.

The TypeScript version must be one that `oxlint-tsgolint` supports.

Do not add a global state library. React Query holds server data; the URL and component state hold the rest.

## 4. Repository structure

```text
grocery-planner/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── index.ts            starts the server
│   │   │   ├── app.ts              builds the Express app, used by tests
│   │   │   ├── auth/               Better Auth setup, membership check
│   │   │   ├── db/                 schema.ts, client.ts, change-household.ts, starter-products.ts
│   │   │   ├── features/           households, members, stores, products, recipes, menus, list, restrictions, events
│   │   │   ├── platform/           config, logger, errors, event bus, http/
│   │   │   └── scripts/            create-household.ts, add-starter-products.ts, seed-dev.ts
│   │   ├── drizzle/                generated SQL migrations
│   │   └── test/                   API tests and test support
│   └── web/
│       ├── public/                 manifest and icons
│       └── src/
│           ├── app/                router, providers, layout
│           ├── pages/              one file per screen, combines features
│           ├── features/           same names as in the API
│           ├── auth/               Better Auth client, sign-in screen
│           └── shared/             api/ (fetch client, query keys, SSE hook), ui/, hooks/
├── packages/
│   └── shared/
│       └── src/
│           ├── schemas/            Zod request and response schemas
│           └── domain/             units, packs, scaling, list calculation
├── e2e/                            Playwright tests
├── deploy/                         compose.yaml, deploy.sh, backup.sh
├── compose.dev.yaml                local PostgreSQL
├── Dockerfile
├── .oxlintrc.json, .oxfmtrc.json, lefthook.yml, knip.json
├── ARCHITECTURE.md                 overview, links to the guide in each app
├── lint/                           Oxlint wiring for the architecture rules
├── AGENTS.md, CLAUDE.md            CLAUDE.md only imports AGENTS.md
└── docs/                           PRODUCT.md, USER_STORIES.md, STARTER_PRODUCTS.md, TECH.md, TECH_TASKS.md
```

- Each API feature has `routes.ts` (HTTP and validation) and `service.ts` (logic and queries). Do not add repository classes or dependency injection.
- In the API, imports only go down: `features` → `auth` → `db` → `platform`. Services do not handle HTTP, and routes do not query the database. `apps/api/ARCHITECTURE.md` has the details, and lint enforces them.
- `packages/shared/domain` contains only pure functions: no database, HTTP, React or current time.
- Unit tests live in a `__tests__` folder next to the files they test. Tests that need PostgreSQL live in `apps/api/test/api`.
- In the web app, imports only go down: `app` → `pages` → `features` → `auth` → `shared`. Features do not import each other. `apps/web/ARCHITECTURE.md` has the details, and lint enforces them.
- `web` never imports from `api`, and `api` never imports from `web`.

## 5. Architecture

### 5.1 Sign-in and access

1. The user signs in with Google through Better Auth, which handles `/api/auth/*`. No other method is enabled in production.
2. Before creating a user, a Better Auth database hook checks that the **verified** Google email, in lower case, exists in `members.email`. If not, sign-in is refused and nothing is stored.
3. Better Auth stores the user and session in our database and sets an HTTP-only, secure, same-origin cookie.
4. On each request, the API finds the member by `user_id`. If there is none, it looks for an unlinked member with the user's verified email and links it. This also covers someone who was removed and added again. Without a match, it returns 403 `NOT_A_MEMBER`.
5. The stored name and picture are updated from Google at each sign-in.

Sessions last 90 days and are extended during use, at most once a day. Better Auth's default is 7 days, too short for a trip every two weeks.

Mount the Better Auth handler **before** `express.json()`, otherwise its requests hang.

Every request checks membership, so removing a member takes effect immediately. It also deletes their sessions and closes their open SSE connections.

All queries are limited to the signed-in member's `household_id`, which never comes from the request. An ID from another household returns 404.

### 5.2 Live updates

`GET /api/events` is one SSE stream per open app. Events carry no data beyond what to refetch:

```text
event: changed
data: {"topic":"list","menuId":"..."}
```

Topics are `list`, `menus`, `recipes`, `products`, `stores`, `household` and `restrictions`.

**Server**

- Publish only after the transaction commits, to connections in the same household. `changeHousehold` does both.
- Send a `ping` event every 15 seconds.
- Send `Content-Type: text/event-stream` and `Cache-Control: no-cache`, and exclude this route from compression.
- The event bus is in memory, so exactly one API process may run. Move to PostgreSQL `LISTEN/NOTIFY` before running more.

**Client**

- `EventSource` sends the same-origin session cookie automatically.
- On every connect, refetch active queries, because events may have been missed.
- If no event arrives for 35 seconds, or the connection closes, reconnect with increasing delays of up to 10 seconds. If the session is no longer valid, show the sign-in screen.
- Reconnect and refetch when the app returns to the foreground.
- While disconnected, show a small "Reconnecting" notice.

### 5.3 Optimistic updates

Optimistic updates apply to ticking, "Already at home", moving a line, and changing portions or days. Forms wait for the server and keep the input if saving fails.

1. Leave the cache as it is and show the server's lines with the unsaved changes laid over them. Each change is a mutation, and a failed one stays until a later change of the same sort on the same line: a status and a move do not replace each other.
2. Send the explicit result, such as `{"status":"taken"}`, never "toggle". This makes retries safe.
3. Abort after 5 seconds.
4. On failure, show the saved line with "Not saved" and a retry. A move to a store that was deleted cannot be retried, so its message says so and can be dismissed. Nothing has to be rolled back, so a newer change cannot be undone.
5. On success, cancel running list queries, write the returned line into the cache and refetch without waiting. A line never flickers back.

Changes to the same line are sent in order, using a React Query mutation `scope` per line. A timed-out request may still have reached the server; the final refetch shows the true state and clears the error if it was saved.

### 5.4 Consistency

Any write that can affect a list runs in one transaction that first locks the household row with `SELECT ... FOR UPDATE`. Writes in a household therefore run one at a time, which prevents conflicting recalculations and deadlocks. The cost is negligible at household scale.

### 5.5 API

JSON under `/api`. Main routes:

| Route                                        | Purpose                                                     |
| -------------------------------------------- | ----------------------------------------------------------- |
| `GET /me`                                    | User, household and members                                 |
| `POST /members`, `DELETE /members/:id`       | Add by email, remove                                        |
| `/stores`, `/products`, `/recipes`, `/menus` | List, create, read, update, delete                          |
| `PATCH /products/bulk`                       | Set store, "buy fresh" or "buy often" for several products  |
| `/menus/:id/dishes`                          | Add, change and remove dishes                               |
| `GET /menus/:id/list`                        | The shopping list                                           |
| `POST /menus/:id/list/items`                 | Add a one-off item or a product extra                       |
| `PATCH /list-items/:id`                      | Status, move, amount and extra of a product line            |
| `PUT`, `DELETE /list-items/:id`              | Edit or delete a one-off item                               |
| `POST /list-items/:id/product`               | Save a one-off item to Products, also as "buy often"        |
| `POST /menus/:id/list/products`              | Add a name and save it to Products                          |
| `POST /menus/:id/list/extras`                | Add several products that are not on the list               |
| `POST /menus/:id/copy`                       | Copy a menu to a new start date                             |
| `GET /people`                                | Members and people without the app, with their restrictions |
| `POST /people`, `PUT`, `DELETE /people/:id`  | Add, rename and remove a person who does not use the app    |
| `/restrictions`                              | Add, change the type of and remove an allergy or dislike    |
| `GET /events`                                | SSE                                                         |
| `GET /health`                                | Server and database check, no sign-in                       |

Errors share one shape: `{"error":{"code":"PRODUCT_IN_USE","message":"...","details":{}}}`. Use 400 for invalid input, 401 not signed in, 403 not a member, 404 not found and 409 conflicts.

## 6. Shopping list calculation

This is the riskiest part of the app. It lives in `packages/shared/domain` as pure functions and is tested before any UI exists.

**Why lines are stored.** Calculating the list on every read would need less storage, but frozen lists must not change when recipes do.

### Units

Amounts are entered in any unit and calculated in three base units:

| Dimension | Base unit | Conversions                                 |
| --------- | --------- | ------------------------------------------- |
| Weight    | g         | 1 kg = 1000 g                               |
| Volume    | ml        | 1 l = 1000 ml, 1 tsp = 5 ml, 1 tbsp = 15 ml |
| Pieces    | pcs       | none                                        |

- Round to 3 decimals after summing and before rounding packs up, so that floating-point noise never adds a pack.
- Round only for display: whole g and ml from 10 upwards, up to 2 decimals for kg and l, pieces rounded up.

### Recalculation

Runs when dishes, recipes, products or menu dates change, for every affected menu that is not frozen. A line of a product has up to two parts: what the menu needs and an extra (US-18). Recalculation changes only the menu part. For each product:

1. **Need:** add up all dishes per dimension. "To taste" means needed with no amount.
2. **Covered:** add up what the product's taken and "at home" lines cover for the menu, which is what each covers minus its extra.
3. **Missing:** need minus covered, never below zero.
4. **Open line:** if something is missing, or the product is needed and has no taken or "at home" line, create or update its one open line. Otherwise delete it, or, if it has an extra, keep it with only the extra and `is_needed = false`. An updated line keeps its manual amount and move.
5. **Taken and "at home" lines:** distribute the need over them, oldest first, up to what each covers beyond its extra. This is the menu part shown.
6. **No longer needed:** delete open and "at home" lines that have no extra. Keep taken lines and every line with an extra, with `is_needed = false`.

A line counts for its menu part (the manual amount, if set) plus its extra. Amount, packs and coverage all use this total. A line with `is_needed = false` counts only its extra, if it has one, and shows "No longer needed" if it has none.

One-off items are never touched.

### What a line covers

Stored when the line leaves the open state and cleared when it is reopened:

- **Taken:** the larger of what is asked and the packs bought × pack size. What is asked is the larger of the amount needed and the manual amount, plus the extra. Pieces are rounded up.
- **At home:** what is asked. Packs do not count.

The largest amount is chosen separately for each dimension. A line that switches directly between taken and "at home", for example from a phone with an old list, never covers less than before, and the list is recalculated.

**Reopening a line:** if the product has another open line, add its need and extra to the reopened line and delete it. Then recalculate, unless the list is frozen.

### Adding an extra

Adding a product extra never changes the recipe, menu or product, and works on frozen lists too.

1. A taken or "at home" line may cover more than its menu part and extra use, for example after a need was lowered. The added amount fills this spare first, oldest line first.
2. The rest joins the extra of the product's open line, or becomes a new open line.

Without an amount, the open line gets an extra, or else the oldest taken or "at home" line, or else a new open line.

Extras belong to their line and are never redistributed between lines. Only reopening a line combines them.

### Frozen lists

A list is frozen when `menus.end_date` is before today in the household's time zone. This is checked at each write, so no scheduled job is needed.

## 7. Data model

```text
households ─┬─ members ──── users
            ├─ stores
            ├─ products ──── recipe_ingredients ──── recipes
            ├─ menus ─┬───── menu_dishes ─────────── recipes
            │         └───── list_items ──────────── products (none for one-off items)
            └─ people, restrictions                  (milestone 3)
```

Conventions:

- Primary keys are UUIDs. Every table has `created_at` and `updated_at`, stored with time zone.
- Amounts are `numeric(12,3)`, and calendar days are `date`. The calculated needs of a list line are `numeric(18,3)`, because they add up many amounts times many portions.
- `unit` is an enum: `g`, `kg`, `ml`, `l`, `tsp`, `tbsp`, `pcs`.
- Names are trimmed. "Unique name" means unique `lower(name)` within a household.
- `?` marks a nullable column.

### Milestone 1

**`households`**: `name`, `time_zone`

**`users`**: managed by Better Auth

| Column           | Notes               |
| ---------------- | ------------------- |
| `email`          | unique, from Google |
| `email_verified` |                     |
| `name`, `image?` | from Google         |

Better Auth also needs `sessions`, `accounts` and `verifications`. Generate their columns with its CLI instead of writing them by hand, and configure it to use UUIDs and these table names.

**`members`**

| Column         | Notes                                              |
| -------------- | -------------------------------------------------- |
| `household_id` | → households                                       |
| `email`        | required, lower case, unique across all households |
| `user_id?`     | → users, unique; empty until the first sign-in     |

The two unique rules enforce one household per person. Dropping them later allows several.

**`stores`**: `household_id`, `name` (unique)

**`products`**

| Column                       | Notes                                                        |
| ---------------------------- | ------------------------------------------------------------ |
| `household_id`               | → households                                                 |
| `name`                       | unique among products that are not deleted                   |
| `unit`                       | usual unit                                                   |
| `store_id?`                  | → stores, set to null when the store is deleted              |
| `buy_fresh`                  | default false                                                |
| `pack_amount?`, `pack_unit?` | both or neither; amount above 0; unit compatible with `unit` |
| `brand_note?`                |                                                              |
| `deleted_at?`                | soft delete, because old menus may still use it              |

**`recipes`**: `household_id`, `name`, `portions` (1 or more), `source_url?` (http or https only), `note?`, `deleted_at?`

Recipe names may repeat, as no story forbids it.

**`recipe_ingredients`**

| Column             | Notes                                   |
| ------------------ | --------------------------------------- |
| `recipe_id`        | → recipes, cascade                      |
| `product_id`       | → products; unique with `recipe_id`     |
| `amount?`, `unit?` | both or neither; empty means "to taste" |
| `position`         | display order                           |

**`menus`**: `household_id`, `start_date`, `end_date` (not before `start_date`)

**`menu_dishes`**

| Column      | Notes                                          |
| ----------- | ---------------------------------------------- |
| `menu_id`   | → menus, cascade                               |
| `recipe_id` | → recipes; may repeat within a menu            |
| `portions`  | 1 or more                                      |
| `day?`      | within the menu's dates; empty means "Any day" |

**`list_items`**: product lines and one-off items share a table because both are ticked, moved and edited the same way

| Column                                              | Notes                                                                                 |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `household_id`                                      | → households                                                                          |
| `menu_id`                                           | → menus, cascade                                                                      |
| `product_id?`                                       | → products; empty for one-off items                                                   |
| `name`, `brand_note?`, `pack_amount?`, `pack_unit?` | copied from the product so frozen lists stay unchanged; one-off items use only `name` |
| `need_g?`, `need_ml?`, `need_pcs?`                  | calculated need; all empty means "to taste", only an extra or one-off                 |
| `custom_amount?`, `custom_unit?`                    | manual amount of the menu part, or the typed amount of a one-off item                 |
| `status`                                            | `open`, `taken` or `at_home`; one-off items cannot be `at_home`                       |
| `covered_g?`, `covered_ml?`, `covered_pcs?`         | see section 6                                                                         |
| `is_needed`                                         | false: the menu does not need it; without an extra, shows "No longer needed"          |
| `is_extra`                                          | a product line has an extra                                                           |
| `extra_g?`, `extra_ml?`, `extra_pcs?`               | amounts of the extra; all empty with `is_extra` means an extra without an amount      |
| `group`, `store_id?`                                | normal group: `store`, `fresh` or `any`                                               |
| `moved_group?`, `moved_store_id?`                   | current group if moved; empty when returned                                           |

- A partial unique index on (`menu_id`, `product_id`) where `status = 'open'` enforces one open line per product.
- Deleting a store changes lines in that store's group, or moved to it, to `any`, in the same transaction. A move to the line's normal group is removed.

### Milestone 2

**`products`** also gets `buy_often`, default false. A list shows a marked product as added when it has a line of that product, so nothing else is stored.

### Milestone 3

**`people`**: `household_id`, `name`. People who do not use the app.

**`restrictions`**

| Column                     | Notes                                        |
| -------------------------- | -------------------------------------------- |
| `household_id`             | → households                                 |
| `member_id?`, `person_id?` | exactly one is set; cascade                  |
| `product_id`               | → products; unique per member and per person |
| `type`                     | `allergy` or `dislike`                       |

Warnings are calculated in the browser when shown and never stored, so they are always current.

### Creating a household

`pnpm household:create --name "..." --email "..." --time-zone "..."` creates the household, its first member and the 120 starter products in one transaction. The app never adds products again later. `pnpm household:add-starter-products --email "..."` adds the missing ones to a household that existed before them; it is started by hand. A test checks that `starter-products.ts` matches `STARTER_PRODUCTS.md`.

## 8. Technical requirements

- **Live updates:** a saved change reaches another connected phone within 5 seconds.
- **Phones:** current iOS Safari and Android Chrome, from 360 px wide. Tap targets are at least 44 px.
- **Security:**
  - HTTPS only, secrets in environment variables, and all input validated.
  - Better Auth's trusted origins are limited to the app's address, and state-changing routes accept only JSON.
  - Helmet sets security headers, including a content security policy without inline scripts.
  - Sign-in and write routes are rate limited, request bodies are limited to 100 kB, and each user can have at most 10 live connections.
  - Errors sent to the browser never contain stack traces or SQL.
- **Reliability:** on shutdown, the server stops accepting requests, closes live connections, finishes running requests and closes the database pool. Database queries have a timeout.
- **Observability:** JSON logs with a request ID that is also returned in error responses. An external monitor checks `/api/health` and sends an email when it fails.
- **Frontend errors:** an error boundary shows a clear message and a reload button instead of a blank screen.
- **Privacy:** logs contain no emails, names, tokens or list contents.
- **Accessibility:** labelled controls, full keyboard use, and status never shown by colour alone. Automated axe checks run on the main screens.
- **Backups:** daily and stored off the Pi, with a restore tested before the first real trip.

## 9. UI approach

- Four bottom tabs: **Menus**, **Shopping**, **Recipes** and **Products** (with the stores). The household's members and sign-out are on a page that opens from the household's circle at the top right of each tab.
- A menu's page shows its dishes and links to its shopping list with the number of lines left to buy. The list is on the Shopping tab, headed by the menu's dates without the year, to fit one line, which open a sheet to choose another menu. Shopping opens the list used last on the device until that menu ends, then the menu not yet ended that starts first, or the newest menu if all have ended. The app opens on the dishes of the current menu if there is one, otherwise on Menus. A menu is current from its start date to its end date in the household's time zone; if menus overlap, the one with the latest start date opens.
- While no dish has a day, a menu’s page is a plain list of its dishes. Once one has, it shows every day of the menu, an empty one as a single line, each with a plus that adds a dish on that day, then the dishes of any day.
- A dish is a compact row that opens a bottom sheet to step its portions, choose its day, open its recipe or remove it; each tap saves at once, and a save that fails is shown on the row if the sheet is closed.
- Removing a dish whose recipe exists does not ask. A notice above the add button offers Undo for the dish removed last until it is dismissed or the page is left. Undo adds the dish again with its recipe, portions and day (any day if that day has left the menu) at the end of its day, but manual changes on list lines that only this dish needed (moved store, changed amount, already at home) do not come back. A dish whose recipe was deleted cannot be put back, so removing it asks first and shows no notice, not even an older one.
- The whole list row toggles the tick. Less common actions (move, at home, edit amount) open in a bottom sheet.
- Checking what is at home before a trip has its own page, opened from the list until the first tick, where one tap marks a line. Its rows never change order.
- Items are added to a list with a field above the tabs that is always there. Typing suggests products and shows where the item will go.
- The store filter is one row of chips, each with the number of lines left, that scrolls sideways and stays at the top while the list scrolls. The choice is kept in the URL, so it is personal and survives a refresh. A chosen store also shows the "Any store" lines, first once the store itself is finished.
- On Menus, Recipes, Products and a menu’s page, the add button floats at the bottom right above the tabs; it is hidden while products are being selected. A menu’s page has the same dots button as its row, beside its dates.
- A row on Menus shows the dates, a "Now" badge on a current menu, the names of its dishes, each once on at most two lines, and the shopping progress ("3 of 6 bought", "Shopping done" or "Nothing to buy"), which follows other members' changes. Lines marked at home are not counted.
- A row on Recipes shows the name, its portions and the number of its ingredients.
- A recipe’s page has Add to a menu as its floating main button, and the dots button of its row beside its name, for editing and deleting.
- Add to a menu, from a recipe’s page or row, is a bottom sheet that is already filled in: the current menu, or else the coming one that starts first, the recipe’s portions and any day.
- On Menus and Recipes, tapping a row opens it, and its dots button shows its actions in a bottom sheet, the most useful first and Delete last.
- The stores and the household's members show only their list with a quiet “+ Add” row under it. The row, and a tap on a store, open a bottom sheet with one focused field; a store is deleted from the end of its sheet. A tap on a member opens a sheet to remove them or to leave, which asks first.
- Allergies and dislikes have their own page, opened from the household's page, with a section for each member and each person who does not use the app. Adding one is choosing the product and then “Allergy” or “Dislike”; a tap on one opens a sheet to change its type or remove it.
- Warnings are matched in the browser by product: a dish and a recipe come with the IDs of their products, and one request brings everyone’s allergies and dislikes. So a changed restriction updates all of them at once. If that request fails, the page says so, because a missing warning would look like safe food.
- An allergy is a filled red label with a warning sign and bold text; a dislike is plain grey text with a thumbs-down.
- A tap on a product opens its form in a bottom sheet; a product is deleted from the end of that sheet.
- A row on Products shows the unit, the usual store, "Buy fresh", the pack and the brand note. Without a store, and unless it is bought fresh, the store's place says "No store" in the `warning` color.
- The search on Products stays at the top while the list scrolls, with the bar of a selection under it. Typing in it while the list is scrolled goes back to the first results.
- A search field has its name inside it instead of a label above.
- Save and Cancel on the pages that edit a recipe or a menu’s dates go back to the page they were opened from, or to the item’s page if the edit page was the first one opened.
- Frozen lists show "This menu has ended, so its list no longer updates".
- Use shadcn/ui for standard elements such as buttons, inputs, dialogs and bottom sheets. Write a custom component only when it has no suitable one.
- Dialogs use the native `<dialog>` element, as in `shared/ui/confirm-dialog.tsx`, because shadcn/ui's dialogs inject a `<style>` element that our content security policy blocks.
- Add each shadcn/ui component when a story first needs it, not all at once.
- Style with Tailwind classes and the Basil theme: shadcn/ui's color variables with our own values, in `apps/web/src/index.css`. Components use these variables and never a fixed color. Do not add another component or styling library.
- Each color has one job. `primary` is for the one main button of a screen, ticks, shopping progress and the current tab; `accent` with a `primary` outline is for what is selected; `input` is for the outline of fields and other controls; `border` is for lines between rows; `destructive` is for errors and deleting, always with words or an icon.
- The theme is the `dark` class on the root element, as in shadcn/ui, set by our own provider in `app/theme-provider.tsx`; the rest is in `features/theme`. The choice is `light`, `dark` or `system` and is saved in the browser, so it belongs to a device and not to a member. `next-themes` was not used, because it sets the first theme with an inline script, which our content security policy blocks. `public/theme.js` does that instead, and a test checks that both read the choice in the same way.
- Both themes give each color the same job, and only the values differ. Text on `primary` and on `destructive` is dark in the dark theme, because these colors are lighter there. A unit test checks the contrast of the pairs in use.
- The switch is a small fridge on the household's page. Its door moves on a tap, and the theme changes when the light in the fridge does. The timing is in `light-delays.ts` and `fridge.css`, which have to match.
- The color variables fade between the themes, not the elements that use them. So elements have no color transition of their own, which would lag behind.
- Avoid dashboards, and decorative animation other than the fridge.

## 10. Testing

| Level                   | Covers                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Unit (Vitest)           | Units, packs, rounding and list calculation. Every worked example in US-08 and US-12 is a test.                         |
| API (Vitest, Supertest) | Every route against real PostgreSQL, including access from another household and by removed members                     |
| End to end (Playwright) | Main flows at phone size. US-10 uses two browser sessions and checks the 5-second limit, failed saves and reconnecting. |

The database is never mocked or replaced with SQLite, because constraints and locking are part of the behaviour.

**Sign-in without Google.** `AUTH_MODE=test` also enables Better Auth's email and password sign-in, for seeded users only, and shows a "Continue as demo user" button. It is the default in `.env.example`, so anyone can run the project without Google credentials. Tests sign in through the API and then use real sessions and cookies, so only the Google step is skipped. The server refuses to start if this is combined with `NODE_ENV=production`. Real Google sign-in is checked by hand in TT-05, TT-09 and before releases that touch authentication.

## 11. Working with coding agents

| Command        | Does                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------ |
| `pnpm dev`     | Starts PostgreSQL, applies migrations, runs API and web                                                      |
| `pnpm db:seed` | Creates two households with example data, so data separation can be checked and the app can be tried locally |
| `pnpm format`  | Formats all files                                                                                            |
| `pnpm lint`    | Runs Oxlint; `pnpm lint:fix` also fixes what it can                                                          |
| `pnpm knip`    | Finds unused files, exports and dependencies                                                                 |
| `pnpm verify`  | Format check, lint, type check, Knip, unit and API tests                                                     |
| `pnpm e2e`     | Playwright tests                                                                                             |

Git hooks give quick feedback. CI remains the real check, because hooks can be skipped:

| Hook         | Runs                                  |
| ------------ | ------------------------------------- |
| `pre-commit` | Oxfmt and Oxlint on staged files only |
| `commit-msg` | Commit message format                 |
| `pre-push`   | Type check, unit tests and Knip       |

In development, Vite forwards `/api` to Express, so the browser sees one address as in production.

**Before US-01**, complete the tasks in `TECH_TASKS.md`. They create the tooling, empty apps, sign-in, live update connection, CI and deployment.

`AGENTS.md` tells agents to:

1. Read the story, its dependencies and this document.
2. Build only that story, adding only the tables and columns it needs.
3. Write tests for its acceptance criteria.
4. Generate migrations with drizzle-kit and never edit one that has been applied.
5. Run `pnpm verify` and `pnpm e2e`, and report failures honestly. Never skip Git hooks or turn off a lint rule to make a check pass.
6. Use flat branch names such as `us-04-save-recipe`, and one pull request per story.
7. Write commit messages that describe the change, not the tool that made it, in the form `[feature|tech|fix] <message>`, with the message starting in lower case.
8. Never commit secrets, personal data, or the address of the real deployment.

## 12. Deployment

### Raspberry Pi

Requires a 64-bit OS. Keep the database on an SSD, because SD cards wear out under database writes.

`deploy/compose.yaml` runs two services:

| Service    | Purpose                                                           |
| ---------- | ----------------------------------------------------------------- |
| `app`      | API and built web app in one image, published only on `127.0.0.1` |
| `postgres` | Database, not reachable from outside Docker                       |

Tailscale is installed on the Pi itself, not in Docker, because Funnel forwards to `127.0.0.1`. The services, Tailscale and Funnel must all start again after a reboot or power cut.

### Public address

Funnel provides a free address such as `https://groceries.<tailnet>.ts.net`, with HTTPS certificates included. No domain is needed.

- Anyone on the internet can reach this address, so sign-in is the only protection. Do not publish the address in the repository.
- Trust forwarded client addresses only from the local proxy. Check that the real client address arrives; otherwise per-address rate limits would treat everyone as one client.
- Never expose anything else through Funnel.
- Choose the machine and tailnet names before installing the app on phones, because changing them changes the address.
- Funnel is in beta and has bandwidth limits that Tailscale does not publish. The app sends little data, so this should not matter.

### Google sign-in

Create an OAuth client in Google Cloud that requests only email and profile, with these redirect addresses:

- `http://localhost:5173/api/auth/callback/google`
- `https://groceries.<tailnet>.ts.net/api/auth/callback/google`

If Google does not allow publishing the app with a `ts.net` address, keep it in testing mode and add each member as a test user in Google Cloud.

### Releases

1. GitHub Actions runs `pnpm verify` and `pnpm e2e` on every pull request.
2. Merging to `master` builds an ARM64 image tagged with the commit and pushes it to GitHub Container Registry.
3. `deploy/deploy.sh <commit>` connects to the Pi over SSH, takes a backup, pulls the image, applies migrations, restarts the app and checks `/api/health`.

Deploying is manual, so a release never interrupts a shopping trip. To roll back, deploy the previous commit; migrations must therefore keep working with the previous version.

### Backups

A nightly `pg_dump` is copied off the Pi and kept for 14 days.

### Configuration

| Variable                                   | Notes                                            |
| ------------------------------------------ | ------------------------------------------------ |
| `DATABASE_URL`, `PORT`, `NODE_ENV`         |                                                  |
| `APP_ORIGIN`                               | Public address                                   |
| `BETTER_AUTH_SECRET`                       | Long random value, different in each environment |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | From Google Cloud                                |
| `AUTH_MODE`                                | `google` or `test`                               |
| `TRUSTED_PROXY_ADDRESS`                    | The only sender whose forwarded address counts   |

### Moving to Railway

Move if home power or internet proves unreliable. Build the same image for Railway's architecture, restore the latest backup there, and add the new address to `APP_ORIGIN` and the Google client. The code does not change, but the address does, so members sign in and install the app again. Buying a domain first would avoid this.

## 13. Risks and open points

| Item                                                    | Response                                                                                                       |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| A home outage makes the list unavailable while shopping | Accepted for now. Do a trial trip first; Railway is the fallback.                                              |
| Google may not accept a `ts.net` address                | Test first, in TT-01. Fall back to testing mode, then to buying a domain.                                      |
| Google sign-in inside the installed iPhone app          | Test on a real phone in TT-09.                                                                                 |
| Tailscale does not document how Funnel handles SSE      | Test on mobile data in TT-09, including after the phone has been locked. Fall back to polling every 3 seconds. |
| Pi model and backup location are not chosen             | Chosen in TT-01 and kept in the private note.                                                                  |

## 14. Repository standards

- **Privacy:** the repository contains no real household data, member emails, deployment address or Pi details. Those live in a private note. Examples and screenshots use seeded data.
- **Commits:** use a personal or GitHub no-reply email, set for this repository only.
- **Automated checks:** Dependabot, CodeQL and GitHub secret scanning are on. Pull request checks need no secrets, so they are safe for forks.
- **Deployment access:** GitHub never holds credentials for the Pi, because deployment is started by hand.
- **Local setup:** the project runs locally with one command and seeded data, without Google credentials.

### Documentation checklist

Complete this after milestone 1:

- [ ] The README explains the problem, shows phone screenshots and a short recording of two phones syncing, and has an architecture diagram.
- [ ] The README explains the main design decisions and links to the code: list recalculation, optimistic updates with rollback, and household data separation.
- [ ] A fresh clone runs by following only the README, without Google credentials.
- [ ] CI is green, and its badge is in the README.
- [ ] The repository has a description, topics and an MIT licence.
- [ ] The Git history has been checked for secrets and personal data.

## 15. Not building

Kubernetes, Terraform, a metrics stack, a separate error tracking service, a staging server, offline support, background jobs, message queues, Redis, microservices, GraphQL, roles, several households per person, push notifications and translations.
