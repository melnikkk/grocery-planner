# Grocery Planner: Technical Tasks Before the Stories

Status: draft v0.4, 2026-12-23. Based on `TECH.md` v0.6.

These tasks prepare the project so that agents can build, test and deploy the stories in `USER_STORIES.md`. The result is an almost empty app, running on the Raspberry Pi, that members can sign in to from their phones.

## How to use this document

- Read `TECH.md` first. It explains the decisions; this document only orders the work.
- Do one task at a time, in order. Start US-01 only when all tasks are done.
- A task is done when every "Done when" item has been checked.
- Do not build product features here. See "Left for the stories" at the end.
- If something is unclear or conflicts with `TECH.md`, stop and ask.

## Overview

| ID    | Task                                  | Who             | Depends on   |
| ----- | ------------------------------------- | --------------- | ------------ |
| TT-01 | Prepare accounts and the Raspberry Pi | Owner           | none         |
| TT-02 | Set up the repository and tooling     | Agent           | none         |
| TT-03 | Create the API and database base      | Agent           | TT-02        |
| TT-04 | Create the web app base               | Agent           | TT-03        |
| TT-05 | Add Google sign-in and access control | Agent           | TT-01, TT-04 |
| TT-06 | Add the live update connection        | Agent           | TT-05        |
| TT-07 | Add end-to-end tests and CI           | Agent           | TT-06        |
| TT-08 | Deploy to the Raspberry Pi            | Agent and owner | TT-01, TT-07 |
| TT-09 | Check on real phones                  | Owner           | TT-08        |

TT-01 and TT-02 can be done at the same time.

---

## TT-01: Prepare accounts and the Raspberry Pi

This needs your accounts and hardware, so an agent cannot do it alone. It also answers the biggest open question early: whether Google accepts a `ts.net` address.

**Steps**

1. Create an empty GitHub repository. Turn on secret scanning with push protection, and turn on private email in your GitHub settings.
2. Install a 64-bit OS on the Pi, with an SSD for the database, SSH access by key, and Docker.
3. Choose the final machine and tailnet names, install Tailscale and turn on Funnel.
4. Create a Google OAuth client with the redirect addresses from `TECH.md` section 12, then try to publish it.
5. Choose where backups are kept, somewhere other than the Pi.

**Done when**

- [ ] A test page on the Pi opens over HTTPS from a phone on mobile data.
- [ ] Funnel still works after the Pi restarts.
- [ ] Google accepts the `ts.net` redirect address, and the app is either published or in testing mode with every member added as a test user.
- [ ] The Pi model, public address and backup location are written in a private note, not in the repository.
- [ ] Secrets are in a password manager, not in the repository.

**If Google rejects the address in both modes,** stop. Decide whether to buy a domain before starting TT-05.

## TT-02: Set up the repository and tooling

**Scope**

- Git repository with a `.gitignore` that excludes `.env` files, and a personal or GitHub no-reply commit email set for this repository only
- pnpm workspaces: `apps/api`, `apps/web`, `packages/shared`, `e2e`
- Strict TypeScript and Vitest, with exact dependency versions and a fixed Node.js version
- Oxlint, Oxfmt and Lefthook, using the configuration files already in the repository root. Lefthook is installed by the `prepare` script.
- Package names `@grocery-planner/web`, `@grocery-planner/api` and `@grocery-planner/shared`, which the import rules rely on
- The scripts the hooks call: `typecheck`, `test:unit` and `knip`
- A new `knip.json` with the entry points of each package
- `README.md` with a short description and setup steps, and an MIT `LICENSE`
- `AGENTS.md` with the rules from `TECH.md` section 11, and a `CLAUDE.md` that only imports it

**Done when**

- [x] `pnpm install` and `pnpm verify` pass on a fresh clone.
- [x] A formatting error, a lint error, a type error, an unused export and a failing test each make `pnpm verify` fail.
- [x] The linter catches a deliberate use of `any`, an unhandled promise, and an import from `api` in `web`.
- [x] Committing a badly formatted file fixes it or stops the commit, without touching unstaged changes.
- [x] A type exported from `packages/shared` can be used in both apps.
- [x] The first commit does not contain a work email, secrets or personal data. Check this before the first push.

## TT-03: Create the API and database base

**Scope**

- Express app, with creating the app separate from starting the server
- Environment variables validated with Zod at startup, and an `.env.example`
- Shared error format, request validation helper and Pino logging without personal data
- `compose.dev.yaml` with PostgreSQL, plus Drizzle and its migration commands
- API tests against a separate, real PostgreSQL database
- `GET /api/health`, which also checks the database
- Security headers, request size limit, request IDs, query timeout and clean shutdown, as described in `TECH.md` section 8

**Done when**

- [x] `pnpm dev` starts PostgreSQL, applies migrations and runs the API.
- [x] `/api/health` succeeds normally and fails when the database is stopped.
- [x] A missing environment variable stops startup and is named in the message.
- [x] Invalid input and unknown API routes return the shared error format.
- [x] Running the tests does not change development data.
- [x] An unexpected error returns a request ID that can be found in the logs, without a stack trace.
- [x] Stopping the server lets a running request finish.

## TT-04: Create the web app base

**Scope**

- React, Vite, React Router and React Query
- Tailwind CSS and shadcn/ui with the default theme, adding only the components used here
- Three bottom tabs, Menus, Recipes and Household, each with a placeholder page
- API client that validates responses with the shared schemas and turns errors into one type
- Web app manifest and icons, without a service worker
- Error boundary with a clear message and a reload button
- Vite forwards `/api` in development; Express serves the built app in production

**Done when**

- [ ] `pnpm dev` now also starts the web app, and all tabs work at 360 px wide.
- [ ] Refreshing a page inside the app does not return 404, in development or in the production build.
- [ ] Unknown `/api` addresses return a JSON error, not the web page.
- [ ] The bottom tabs are not covered by the iPhone home indicator.
- [ ] The production build works with the content security policy and shows no browser console errors.

## TT-05: Add Google sign-in and access control

This is the technical base for US-01. The screens for viewing, adding and removing members stay in US-01.

**Scope**

- Better Auth as described in `TECH.md` section 5.1
- Tables: `households`, `members`, `users`, `sessions`, `accounts`, `verifications`
- Check that the signed-in user is a member, used by every route except health and sign-in
- `GET /api/me`, a sign-in screen, sign-out, and a clear message for people who are not members
- `pnpm household:create`, without starter products, which US-17 adds
- `pnpm db:seed`, which creates two households
- `AUTH_MODE=test` for automated tests and local use, with a "Continue as demo user" button
- Rate limits on sign-in and write routes

**Done when**

- [ ] A person whose email was added can sign in with Google on `localhost`, stays signed in after a restart, and can sign out.
- [ ] A person whose email was not added sees a clear message, and nothing about them is stored.
- [ ] `/api/me` returns 401 when signed out and 403 when the membership was removed.
- [ ] Tests show that each seeded user gets only their own household.
- [ ] The server does not start with `AUTH_MODE=test` and `NODE_ENV=production`.
- [ ] A fresh clone can be run and signed in to without Google credentials.
- [ ] Too many sign-in attempts return 429.

## TT-06: Add the live update connection

**Scope**

- `GET /api/events`, the in-memory event bus and a ping every 15 seconds
- One React hook that connects, reconnects, refetches and shows "Reconnecting"
- A limit of 10 connections per user
- A function for stories to call after saving, which notifies one household

**Done when**

- [ ] Tests show that an event reaches every connection in the same household and none in another.
- [ ] Signed-out users cannot connect.
- [ ] After the API restarts, the app reconnects by itself and refetches its data.
- [ ] Closed connections are removed from the server.

## TT-07: Add end-to-end tests and CI

**Scope**

- Playwright at phone size, using test sign-in
- An example test with two browser sessions, for US-10 to build on
- GitHub Actions running `pnpm verify` and `pnpm e2e` on every pull request
- `master` protected: changes need a pull request with passing checks
- Dependabot, CodeQL and automated accessibility checks

**Done when**

- [ ] `pnpm e2e` passes locally and in CI with no Google account.
- [ ] The tests cover sign-in, the three tabs and sign-out.
- [ ] A failing test makes the pull request check fail and saves a trace.
- [ ] The checks need no repository secrets.

## TT-08: Deploy to the Raspberry Pi

**Scope**

- `Dockerfile` that runs as a non-root user, and an ARM64 image published from `master`
- `deploy/compose.yaml`, `deploy/deploy.sh` and `deploy/backup.sh`, as described in `TECH.md` section 12
- Nightly backups copied off the Pi and kept for 14 days
- Log size limits, so logs cannot fill the disk
- An external monitor that checks `/api/health` and sends an email when it fails
- Deploy, rollback and restore steps in `deploy/README.md`, without real addresses

**Done when**

- [ ] One command deploys a chosen commit and fails clearly if the health check fails.
- [ ] The previous commit can be deployed again.
- [ ] The app, database and Funnel return by themselves after the Pi is unplugged and restarted.
- [ ] A backup from another location has been restored into an empty database and checked.
- [ ] PostgreSQL cannot be reached from the internet or the home network.
- [ ] Stopping the app sends an email alert.
- [ ] Rate limits see the real client address through Funnel.
- [ ] The real household and its first member exist.

## TT-09: Check on real phones

Do this on every member's phone, using mobile data. Add the other members with a temporary database command, because the screen for it comes in US-01.

**Done when**

- [ ] The app can be added to the home screen and opens without browser controls.
- [ ] Google sign-in works from the installed app.
- [ ] The member is still signed in after closing the app and restarting the phone.
- [ ] Pings arrive about every 15 seconds through Funnel, not in delayed groups.
- [ ] After the phone has been locked for 10 minutes, the app reconnects within 5 seconds of being opened.
- [ ] The results are written in `TECH.md` section 13, without the real address.

**If a check fails**

| Problem                                 | Response                                                                   |
| --------------------------------------- | -------------------------------------------------------------------------- |
| Live updates are delayed or cut off     | Refetch every 3 seconds instead, as described in `TECH.md`                 |
| Sign-in fails only in the installed app | Try to fix it; otherwise use the app in the browser for now                |
| Funnel is unreliable                    | Decide between buying a domain for Cloudflare Tunnel and moving to Railway |

---

## Left for the stories

| Not built here                                              | Belongs to                              |
| ----------------------------------------------------------- | --------------------------------------- |
| Household and member screens                                | US-01                                   |
| Stores, products, recipes and menus, including their tables | US-02 to US-07                          |
| Starter products                                            | US-17                                   |
| Unit conversion and list calculation                        | US-04, US-08 and US-12                  |
| Optimistic updates and retry                                | US-10                                   |
| Full README, screenshots and recording                      | After milestone 1, `TECH.md` section 14 |
