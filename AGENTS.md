# Project Guide

Working rules for coding agents in this repository. [CONTRIBUTING.md](CONTRIBUTING.md) covers
setup and pull requests for everyone.

## Workflow

- Use `pnpm`, not `npm` or `npx`.
- Checks: `pnpm lint` (Oxlint, `oxlint.config.ts`), `pnpm types`, `pnpm test`, and
  `pnpm test:db` for database flows (local `emuready_test` only). Test kinds and locations are
  in CONTRIBUTING.md under Testing. `pnpm check` runs `oxlint --fix` and then types, so it
  changes files. The pre-push hook runs lint, types, `pnpm knip` (unused code) and
  the unit tests the pushed commits affect.
- Lint enforces the code rules it can, including import boundaries, schema placement, error
  types, props access and persistence file names. Fix what it reports; disable comments are themselves a lint error.
- `pnpm types` runs `prisma generate --sql`, which needs `DATABASE_URL` (copy `.env.local` into
  a fresh worktree).
- Branch from `staging` and target `staging`. Releases merge `staging` into `master`.
- Do not run `pnpm dev`, `pnpm build`, `pnpm start`, `pnpm run deploy`, migrations, seeds or
  data scripts unless the user asks.
- Never deploy, commit or push unless the user asks for that exact action. Fixing a PR,
  addressing review comments or checking CI does not imply permission to commit or push.

## Domain

- A Listing is a handheld compatibility report: game plus handheld device plus emulator.
- A PC Listing is a PC compatibility report: game plus PC hardware plus emulator.
- User-facing text says "Compatibility Report", "Handheld Report", "PC Report" or
  "PC Compatibility Report", never "listing" (checked by lint).
- Listings and PC Listings stay behaviorally aligned for voting, comments, moderation, trust
  effects, notifications and approval flows. That behavior lives once, in the modules under
  `src/features/reports/` (approval, comments, votes, list, create, edit, delete and others). A
  service is written once and gets a store per report kind; only the hardware parts differ.
  Report rules several modules use (visibility, vote policy, list filters, caches) live in
  `src/features/reports/server/`.
  Database tests in `tests/database/report-*.test.ts` run each flow for both kinds with
  `describe.each`; extend them when a flow changes.

## Architecture

New and actively refactored code lives in feature modules under
`src/features/<domain>/<module>/`, following
[Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md):

- `shared/`: Zod schemas, types, constants and pure helpers usable by client and server.
- `server/`: repositories, services, policies, mappers and the feature's tRPC router.
- `client/`: hooks, components and workflow views. `client/admin/` for admin-only workflows.

Code several modules of one domain use goes in the domain's own `shared/` (client-safe) or
`server/` folder, such as `src/features/reports/server/`. Only a module's `server/` layer may
import the domain `server/` folder. Code that combines features (one service built from
another feature's repository) goes in `src/server/api/*-composition.ts`.

Lint enforces the import boundaries between features and layers, and keeps server libraries out
of `client/` and `shared/`. Add a new server-only dependency to `serverOnlyImports` in
`oxlint.config.ts`.

Server layers:

- tRPC routers are transport adapters: auth context, validated input, a service or repository
  call, response formatting. No business logic in routers, and no raw Prisma queries (checked by
  lint).
  `src/server/api/root.ts` only composes routers.
- Feature procedures declare `.output(...)` with Zod schemas from the feature's
  `shared/*.schemas.ts` (or `src/schemas/*` for legacy code).
- Input defaults live once, in the Zod schema. A list input that may be omitted ends in
  `.prefault({})`, never `.optional()`. Services and repositories take the parsed `z.output` type without fallbacks.
- All database access goes through repository classes. Feature repositories extend
  `PrismaRepository` or `PrismaWriteRepository` from `src/server/persistence/prisma.repository.ts`.
- Repositories expose use-case operations with named `select` contracts, not generic CRUD.
  Selects, filters and orderings live in `server/persistence/<topic>.prisma.ts` (lint checks
  the name; Prisma error mapping goes in `<topic>.errors.ts`). Derive record types from Prisma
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
- In `src`, import with `@/`, or `./` within the same folder and its subfolders.
- No unused exports or speculative helpers. Remove dead code when refactoring.

## Comments

- Comments are rare, factual and as short as possible. They explain only what the code cannot:
  an external constraint (an API's behaviour, a platform limit, a legal requirement), a business
  invariant, or the reason for a deliberate choice that would otherwise look wrong.
- Prefer clear names, smaller functions and tests over comments. Never narrate or restate the
  code.
- A comment that explains or excuses our own code (a workaround, an odd name, an
  inconsistency) means the code needs fixing. If it can't be fixed in this change, write
  `TODO(#123): ...` with the issue that tracks it (lint checks the issue reference).
- Entry points may state their arguments and environment variables. Licence headers are fine.

## React and UI

- Check `src/components/ui/` before writing new markup: `Button`, `Badge`, `Card`, table
  utilities, form components, `LoadingSpinner` and dialogs.
- One component per file, with its props type named `Props`.
- Filter controllers own interaction handlers, collapsed badges, active summaries and analytics.
  They emit analytics once, after `onChange`, using `filterAnalytics` and `selectedLabels`.
  Filter content components are presentational; URL/state hooks own URL sync and local state.
- Reuse `FilterSidebarShell`, `CollapsedBadges`, `ActiveFiltersSummary`, `MobileFilterSheet` and
  the option mappers in `src/utils/options.ts`.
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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
