# Agent guide

Read `PRODUCT.md` for what the app does and `ARCHITECTURE.md` for how it is built. `ARCHITECTURE.md` links to a guide for each part: read that guide before changing the part. If the documents conflict with each other, with the code or with the request, stop and ask.

## Rules

1. Build only what was asked, adding only the tables and columns it needs. `PRODUCT.md` lists what is left out on purpose.
2. Update `PRODUCT.md` in the same pull request when the app behaves differently, and the architecture guide when a decision or structure changes.
3. Write tests for the new behavior. Put unit tests in a `__tests__` folder next to the files they test, and tests that need PostgreSQL in `apps/api/test/api`.
4. Generate migrations with drizzle-kit and never edit one that has been applied.
5. Run `pnpm verify` and `pnpm e2e`, and report failures honestly. Never skip Git hooks or turn off a lint rule to make a check pass.
6. Use flat branch names such as `copy-past-menu`, and one pull request per change.
7. Write commit messages that describe the change, not the tool that made it, in the form `[feature|tech|fix] <message>`, with the message starting in lower case.
8. Never commit secrets, personal data, or the address of the real deployment.

## Commands

| Command                               | Does                                                                          |
| ------------------------------------- | ----------------------------------------------------------------------------- |
| `pnpm dev`                            | Starts PostgreSQL, applies migrations, runs the API and the web app           |
| `pnpm db:seed`                        | Creates two example households with demo sign-in users (development only)     |
| `pnpm household:create`               | Creates a household and its first member (`--name`, `--email`, `--time-zone`) |
| `pnpm household:add-starter-products` | Adds the missing starter products to an existing household (`--email`)        |
| `pnpm format`                         | Formats all files                                                             |
| `pnpm lint`                           | Runs Oxlint; `pnpm lint:fix` also fixes what it can                           |
| `pnpm knip`                           | Finds unused files, exports and dependencies                                  |
| `pnpm verify`                         | Format check, lint, type check, Knip, unit and API tests                      |
| `pnpm e2e`                            | Builds the app and runs the Playwright tests on a separate database           |
