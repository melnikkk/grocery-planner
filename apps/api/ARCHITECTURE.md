# API architecture

How `apps/api/src` is organised, which imports are allowed and how to write a feature. The [root guide](../../ARCHITECTURE.md) shows how the API fits with the rest and lists the main decisions.

## Layers

```text
src/
├── index.ts            starts the server
├── app.ts              builds the Express app and mounts every route
├── scripts/            command line entry points
├── features/<name>/    one domain, such as members, recipes or list
│   ├── routes.ts       HTTP: validation, handlers and the route list
│   └── service.ts      rules and queries
├── auth/               sign-in, sessions, membership check
├── db/                 client, schema, migrations, seed, household write helper
└── platform/           code that knows nothing about the domain
    ├── http/           HTTP errors, middleware, rate limits, server, static files
    └── ...             config, logger, domain errors, event bus
```

## Import rules

Imports only go down. A layer may use any layer below it:

```text
app.ts, index.ts, scripts → features → auth → db → platform
```

1. **Only `routes.ts`, `auth/` and `platform/http/` handle HTTP.** Services do not import Express or HTTP errors, so scripts and other services can use them.
2. **Routes do not query the database.** They pass it to a service, which owns the queries.
3. **A feature does not import another feature** unless that direction is allowed.
4. **Only tests import test code.** Tests may import from any layer.

### When a feature needs another feature

Changing dishes, recipes, products or stores changes shopping lists in the same transaction, so `menus`, `recipes`, `products` and `stores` may import `list`. Deleting a product is refused while someone has a restriction for it, so `products` may import `restrictions`. `.oxlintrc.json` allows only those directions:

```json
"api-architecture/import-boundaries": ["error", { "featureImports": { "recipes": ["list"] } }]
```

`list` must never import them back. If two other features seem to need each other, look for a rule that belongs in `packages/shared` or a single owner for the data.

## Writing a feature

### Routes

Name each handler, and list the routes at the bottom of the file. A handler reads the request, calls one service function and sends the answer:

```ts
const removeMemberHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(memberParamsSchema, req.params);
    await removeMember(dependencies, accessOf(res).householdId, id);
    res.status(204).end();
  };

export const memberRoutes = (dependencies: ChangeDependencies): Router => {
  const router = Router();
  router.delete('/members/:id', removeMemberHandler(dependencies));
  return router;
};
```

The household always comes from `accessOf(res)`, never from the request.

### Services

Change a household's data through `changeHousehold`. It locks the household, runs the change in one transaction and announces it only after the commit:

```ts
export const removeMember = (
  dependencies: ChangeDependencies,
  householdId: string,
  memberId: string,
): Promise<void> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    assertCanRemove(await memberIds(transaction, householdId), memberId);
    await deleteMember(transaction, householdId, memberId);
    afterCommit.publish({ topic: 'household' });
  });
```

- Functions that take part in a change receive the `Transaction`, not the `Database`, so they can be combined.
- Never call `changeHousehold` inside another one: the inner call would wait for the outer lock until it times out.
- Every query on household data filters by `householdId`. A record from another household is "not found".
- Keep rules in named functions, apart from the queries. Put real calculations in `packages/shared` as pure functions.
- Do not add repositories, controllers or dependency injection. Tests use a real database, so nothing needs to be swapped.

### Errors

| Situation                       | Throw                                         | Answer           |
| ------------------------------- | --------------------------------------------- | ---------------- |
| A record does not exist         | `notFound()`                                  | 404              |
| A rule refuses the change       | `DomainError('conflict', ...)`                | 409              |
| Invalid input                   | nothing, `validate` does it in the route      | 400              |
| Something only HTTP knows about | `AppError(status, ...)` in a route or `auth/` | the given status |
| A bug                           | `Error`                                       | 500, no details  |

Throwing inside a transaction is correct, because the exception is what rolls it back. Do not check for duplicates before inserting: insert, then use `isUniqueViolation` to recognise the refused row. Checking first leaves a race.

Every error has the same shape: `{"error":{"code":"PRODUCT_IN_USE","message":"...","details":{}}}`. It never contains a stack trace or SQL.

### Data ownership

- `features/members` owns `/me` and the members of a household. `auth/membership.ts` only answers who may sign in and links a user to their member.
- `features/households` creates households and adds starter products to existing ones, both for command line scripts. Adding skips `changeHousehold`: the insert ignores names that exist, so it needs no lock, and a separate process cannot reach the event bus.
- `db/insert-household.ts` creates a household with its starter products, for the command line script and the development seed. `db/insert-starter-products.ts` holds the insert it shares with the command for existing households.
- `features/restrictions` owns the people who do not use the app and the restrictions of everyone. `GET /people` lists the members too, so one answer holds everyone who eats. A restriction shows its product's name, so a change to a product is announced as `restrictions`. Removing a member or person removes their restrictions in the database.
- `db/select-members.ts` lists the members with the names they are shown by, for `features/members` and `features/restrictions`.
- `db/insert-member.ts` adds a member for both features, so a taken email is refused in one place.
- `db/recipe-product-ids.ts` selects the products of a recipe, which recipes and the dishes of menus carry so that the web app can warn about allergies and dislikes.
- `db/assert-own-products.ts` checks that chosen products belong to the household and are not deleted, for recipes and restrictions.
- `db/assert-own-store.ts` checks that a chosen store belongs to the household, for products, one-off items and product extras.
- Only `auth/` writes to sessions, users and accounts. A feature that must end someone's sessions calls a function there. The development seed is the one exception.
- `features/products` reads the recipe tables to refuse deleting a product in use, without importing `features/recipes`. A change to a product is announced as `recipes` too, because recipes show product names.
- Deleting a product or a recipe only sets `deleted_at`, so that menus can keep showing it. Queries take the household's rows through `db/not-deleted.ts`. A recipe's own ingredients are read without that filter, because they belong to it whatever happened to the product.
- `features/menus` owns menus and their dishes. It reads the recipes table to copy the portions and show the names, without importing `features/recipes`. A changed or deleted recipe is announced as `menus` too.
- `features/list` owns the shopping list lines. It reads menus, dishes, recipes, products and stores without importing their features. Whatever changes what a menu needs calls it inside the same change, and each changed menu is announced as `list`. It also counts the taken and open lines of each menu for the list of menus. It also owns one-off items, product extras and what a member changes on a line; recalculation leaves one-off items and extras alone. Inside it, `recalculation.ts` owns the queries that bring lists up to date, `plan-lines.ts` decides what to write, `status.ts` changes what a line covers, `product-extras.ts` adds and changes extras, `item-linking.ts` turns a one-off item into a product line and `deleted-product.ts` turns the extras of a deleted product back into one-off items. Whatever changes a normal or moved group ends the moves that now point at the normal group.
- Saving a one-off item to Products, and adding a new name while saving it, live in `features/products`, because they may create a product and `list` must not import `products`.
- `db/menu-dates.ts` holds the rules for when a menu is current and when it has ended. The second is shared by `features/menus`, which reports it, and `features/list`, which stops recalculating.
- All tables stay in `db/schema.ts`, because they reference each other across features.

## Routes

Everything is JSON under `/api`. `/stores`, `/products`, `/recipes` and `/menus` have the usual routes to list, create, change and delete. The others:

| Route                                            | Purpose                                                       |
| ------------------------------------------------ | ------------------------------------------------------------- |
| `GET /me`                                        | The user, the household and its members                       |
| `POST /members`, `DELETE /members/:id`           | Add by email, remove                                          |
| `PATCH /products/bulk`                           | Set the store, "buy fresh" or "buy often" of several products |
| `/menus/:id/dishes`                              | Add, change and remove dishes                                 |
| `POST /menus/:id/copy`                           | Copy a menu to a new start date                               |
| `GET /menus/:id/list`                            | The shopping list                                             |
| `POST /menus/:id/list/items`                     | Add a one-off item or a product extra                         |
| `POST /menus/:id/list/products`                  | Add a name and save it to Products                            |
| `POST /menus/:id/list/extras`                    | Add several products that are not on the list                 |
| `PATCH /list-items/:id`                          | One change to a line: status, move, amount or extra           |
| `PUT`, `DELETE /list-items/:id`                  | Edit or delete a one-off item                                 |
| `POST /list-items/:id/product`                   | Save a one-off item to Products                               |
| `GET /people`                                    | Members and people without the app, with their restrictions   |
| `POST /people`, `PUT`, `DELETE /people/:id`      | Add, rename and remove a person without the app               |
| `/restrictions`                                  | Add, change the type of and remove an allergy or dislike      |
| `GET /events`                                    | Live updates                                                  |
| `/auth/*`, `GET /sign-in-options`, `GET /health` | The only routes that need no membership                       |

Requests set the result, such as `{"status":"taken"}`, and never toggle, so a retry is safe.

## Sign-in and access

1. Better Auth handles `/api/auth/*`. `auth/routes.ts` lets through only the endpoints the app uses, and is mounted before `express.json()`, because it reads the body itself.
2. Before a user is created, a database hook checks that their verified Google email is in `members`. If not, sign-in is refused and nothing is stored.
3. Sessions are rows in our database, with an HTTP-only, same-site cookie. They last 90 days and are extended at most once a day. Better Auth's default of 7 days is too short for a trip every two weeks.
4. Every request behind `requireMember` looks up the member again, so removing one takes effect at once. It also deletes their sessions and closes their live connections. A signed-in user without a membership is linked to an unclaimed member with their verified email, which covers someone who was removed and added again. Without one, the answer is 403 `NOT_A_MEMBER`.
5. The name and picture are updated from Google at each sign-in, the email never is. Google's tokens are not stored.

`members.email` and `members.user_id` are each unique over all households. Together they enforce one household for each person.

## Live updates

`GET /api/events` is one server-sent events stream for each open app. An event only says what to refetch: `{"topic":"list","menuId":"..."}`. The topics are in `packages/shared/src/schemas/live-event.ts`.

- `changeHousehold` publishes after the commit, and only to the same household.
- A ping goes out every 15 seconds, so that the client notices a dead connection.
- The event bus is in memory, so exactly one API process may run. Move to PostgreSQL `LISTEN/NOTIFY` before running more.

## Consistency

`changeHousehold` locks the household row with `SELECT ... FOR UPDATE`, so changes in one household run one at a time. This prevents conflicting recalculations and deadlocks, and costs nothing noticeable at the size of a household.

Whether a menu has ended is decided at each write, from the end date and the household's time zone. No scheduled job is needed.

## Database

`db/schema.ts` is the reference for tables and constraints. What it does not explain:

- Amounts are `numeric(12,3)`. The amounts of a list line are `numeric(18,3)`, because they add up many amounts times many portions.
- An amount and its unit are both set or both empty. An ingredient without them is "to taste".
- `list_items` holds product lines and one-off items together, because both are ticked, moved and edited in the same way.
- A list line copies the product's name, brand note and pack size, so that the list of an ended menu stays as it was.
- `group` and `store_id` are a line's normal group. `moved_group` and `moved_store_id` are set only while it is moved.
- A partial unique index allows one open line for each product on a menu.
- Deleting a store moves its lines, and the lines moved to it, to "Any store" in the same transaction.
- Food warnings are not stored. The browser works them out from the restrictions.

The [shared guide](../../packages/shared/ARCHITECTURE.md) explains `covered_*`, `extra_*`, `is_needed` and the recalculation.

Migrations must keep working with the previous release, because a rollback deploys the old version on the new schema.

## Security and reliability

- Helmet sets a content security policy without inline scripts or styles. State-changing routes accept only JSON, up to 100 kB.
- Sign-in attempts are limited by address and writes by user. `X-Forwarded-For` counts only from `TRUSTED_PROXY_ADDRESS`; otherwise everyone behind Funnel would look like one client.
- Database queries stop after 10 seconds.
- On `SIGTERM` the server stops accepting requests, closes live connections, finishes running requests and closes the pool, for at most 10 seconds.
- Logs are JSON with a request ID, which the answer has as `X-Request-Id`. Error messages are not logged, because database errors can carry the data of a query.
- The server refuses to start with `AUTH_MODE=test` in production, and listens only on this machine in that mode.

## Tests

Unit tests live in a `__tests__` folder next to the code. Tests that need PostgreSQL live in `test/api` and go through real routes where possible. Every route needs a test for another household's data.

## How the rules are enforced

`lint/architecture.ts` holds the rules, and `lint/__tests__` tests them.

| Rule                                 | Reports                                                                                                                                |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `api-architecture/file-location`     | Unknown folders, loose files in `src` or `features`                                                                                    |
| `api-architecture/import-boundaries` | Upward imports, imports between features, HTTP in services, `db/` or the rest of `platform/`, queries in routes, test code in app code |

Lint reads imports, not behaviour. In review, also check that:

- writes to household data use `changeHousehold`
- queries filter by household
- handlers stay short, and services use only the tables they own
