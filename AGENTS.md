# Project Guide

Working rules for coding agents in this repository. [CONTRIBUTING.md](CONTRIBUTING.md) covers
setup, pull requests and comment style for everyone.

## Workflow

- Use `pnpm`, not `npm` or `npx`.
- Checks: `pnpm lint` (Oxlint, `oxlint.config.ts`), `pnpm types`, `pnpm test`. `pnpm check`
  runs `oxlint --fix`, so it changes files. The pre-push hook runs lint, types and the tests the
  pushed commits affect.
- Lint enforces the code rules it can, including import boundaries, schema placement, error
  types and component props. Fix what it reports; disable comments are themselves a lint error.
- `pnpm types` runs `prisma generate --sql`, which needs `DATABASE_URL` (copy `.env.local` into
  a fresh worktree).
- Branch from `staging` and target `staging`. Releases merge `staging` into `master`.
- Planning lives in Linear (team EmuReady, key EMU). New GitHub issues sync into Linear Triage.
- Do not run `pnpm dev`, `pnpm build`, `pnpm start`, `pnpm run deploy`, migrations, seeds or
  data scripts unless the user asks.
- Never deploy, commit or push unless the user asks for that exact action. Fixing a PR,
  addressing review comments or checking CI does not imply permission to commit or push.
- Commit as the current git user. Git hooks reject AI credit trailers and AI tool branch names.

## Domain

- A Listing is a handheld compatibility report: game plus handheld device plus emulator.
- A PC Listing is a PC compatibility report: game plus PC hardware plus emulator.
- User-facing text says "Compatibility Report", "Handheld Report", "PC Report" or
  "PC Compatibility Report", never "listing".
- Listings and PC Listings stay behaviorally aligned for voting, comments, moderation, trust
  effects, notifications and approval flows. That behavior lives once in
  `src/features/reports/<module>/` (approval, comments, votes, list, create, edit, delete). A
  service is written once and gets a store per report kind; only the hardware parts differ. Database tests in
  `tests/database/report-*.test.ts` run each flow for both kinds with `describe.each`; extend
  them when a flow changes.

## Architecture

New and actively refactored code lives in feature modules under
`src/features/<domain>/<module>/`, following
[Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md):

- `shared/`: Zod schemas, types, constants and pure helpers usable by client and server.
- `server/`: repositories, services, policies, mappers and the feature's tRPC router.
- `client/`: hooks, components and workflow views. `client/admin/` for admin-only workflows.

Lint enforces the import boundaries between features and layers. It cannot see server-only
libraries: `shared/` must not import them either.

Server layers:

- tRPC routers are transport adapters: auth context, validated input, a service or repository
  call, response formatting. No business logic in routers, and no raw Prisma queries (lint
  checks feature routers only; legacy routers under `src/server/api/routers` still have them).
  `src/server/api/root.ts` only composes routers.
- Feature procedures declare `.output(...)` with Zod schemas from the feature's
  `shared/*.schemas.ts` (or `src/schemas/*` for legacy code).
- All database access goes through repository classes. Feature repositories extend
  `PrismaRepository` or `PrismaWriteRepository` from `src/server/persistence/prisma.repository.ts`.
- Repositories expose use-case operations with named `select` contracts (in a
  `server/persistence/` subfolder), not generic CRUD. Derive record types from Prisma
  `GetPayload` plus those selects.
- Services depend on the concrete repository. Add repository interfaces only for real
  boundaries (several implementations, external providers).
- Multi-step logic, external API calls and calculations belong in services.
- Use policy functions for access rules shared across transports.
- Use `AppError` and `ResourceError`, not raw `Error` or strings (lint checks feature server
  code and `TRPCError` everywhere).
- Use `protectedProcedure`, `adminProcedure` and `permissionProcedure(...)`, not ad hoc
  permission checks.

## Mobile API contracts

The mobile app (`Producdevity/EmuReadyAppClosed`, usually checked out next to this repo as
`../EmuReadyApp`) consumes `/api/mobile`.

- Before changing a mobile response or adding a `legacy` select, route, schema or mapper, check
  which fields the app actually reads.
- Don't keep fields only because an old payload had them. Remove unused fields, migrate the
  app, or keep one endpoint with a small superset.
- A legacy contract needs an owner, a reason and a removal path.

## Database

- Treat database changes as high risk. Data-model changes go to the user for review first.
- Migrations, seeds, `db:push` and data scripts need explicit approval, and only target the
  local database from `.env.local`.
- Generate migrations with Prisma. When Prisma can't express a change (a CHECK constraint, a
  data backfill), create the migration with `--create-only` and add only that SQL to it. Never
  edit a migration that has been applied anywhere.
- Prisma Client is generated to `prisma/generated/client`. Import from `@orm`, `@orm/client` and
  `@orm/sql`.

## TypeScript

- No casts that hide a type problem.
- Derive types from existing contracts (Prisma `GetPayload`, Zod `z.input`/`z.output`, tRPC
  `RouterInput`/`RouterOutput`, `ReturnType`, `typeof`) before writing a new interface.
- Import enum values from `@orm`, in tests too.
- No unused exports or speculative helpers. Remove dead code when refactoring.
- Comments follow [CONTRIBUTING.md](CONTRIBUTING.md#comments): only for constraints outside our
  control. A comment that explains or excuses our own code means the code needs fixing.

## React and UI

- Check `src/components/ui/` before writing new markup: `Button`, `Badge`, `Card`, table
  utilities, form components, `LoadingSpinner` and dialogs.
- Filters follow [the filter guide](src/app/listings/shared/components/FILTERS.md).
- Large lists never load at once. Give `Autocomplete` or `MultiSelect` a `RemoteOptions` hook, such
  as `useDeviceOptions`. The picker loads the first page when it opens or the search changes, and
  the next one near the end of the list. Pass the current choice through `selectedOption` or
  `selectedOptions`, so it stays visible when it is not on a loaded page.

## Analytics and monitoring

- GA4 events are declared in the Zod catalog in `src/lib/analytics/events.ts` and sent only
  through `trackEvent`. Use GA4 recommended events where one fits, otherwise `object_action`
  snake_case names; at most 10 params.
- Never send user IDs, emails, comment text or other PII. Catalog IDs (device, emulator), names,
  labels and search terms sent through `trackSearch` (it drops terms that look like personal data)
  are fine. Events are sent only from the client. `src/lib/analytics/pageContext.ts` cleans the
  page URL, title and referrer; a new route with a person in its path or title needs a rule there.
- Google Analytics loads only after the cookie banner's Analytics choice (basic Consent Mode);
  `gtag` in `src/lib/analytics/gtag.ts` is the only sender and checks consent. Sentry tracing
  and replay follow its Performance choice (`src/lib/monitoring.ts`). Error reports are always on,
  without query strings. `ConsentSync` applies a changed or withdrawn choice in every open tab.
- New tracking that stores anything on the device or identifies a person needs a consent
  category and a privacy-page update in the same change.

## Security

- For writes where ownership matters, use `ctx.session.user.id`, never a user ID from input.
- Pass `requestingUserRole` where admin overrides are supported.
- Use transactions for multi-step writes that must stay consistent.
- Validate input at API boundaries with Zod.

## Verification

- Reproduce the failing behaviour first, and show it fixed through the real entry point (the
  endpoint, the page or a test that calls them). Prisma changes: `pnpm prisma validate`.
- If a check can't run, report the exact blocker.

## Next.js

Next.js changes faster than model training data. Before Next.js work, read the relevant guide
in `node_modules/next/dist/docs/`.
