# Agent guide

Read `docs/TECH.md` for the decisions, `docs/TECH_TASKS.md` for the task list and `docs/USER_STORIES.md` for the stories. If they conflict, stop and ask.

Read `ARCHITECTURE.md` first. It links to the guide for each app: read that guide before changing the app.

## Rules

1. Read the story, its dependencies and `docs/TECH.md`.
2. Build only that story, adding only the tables and columns it needs.
3. Write tests for its acceptance criteria. Put unit tests in a `__tests__` folder next to the files they test, and tests that need PostgreSQL in `apps/api/test/api`.
4. Generate migrations with drizzle-kit and never edit one that has been applied.
5. Run `pnpm verify` and `pnpm e2e`, and report failures honestly. Never skip Git hooks or turn off a lint rule to make a check pass.
6. Use flat branch names such as `us-04-save-recipe`, and one pull request per story.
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
