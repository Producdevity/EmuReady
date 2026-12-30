# Architecture

Where code goes and why. The short rules are in [AGENTS.md](../AGENTS.md).

## Feature modules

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

## Server layers

- tRPC routers are transport adapters: auth context, validated input, a service or repository
  call, response formatting. No business logic in routers, and no raw Prisma queries.
  `src/server/api/root.ts` only composes routers.
- Feature procedures declare `.output(...)` with Zod schemas from the feature's
  `shared/*.schemas.ts` (or `src/schemas/*` for legacy code).
- Input defaults live once, in the Zod schema. A list input that may be omitted ends in
  `.prefault({})`, never `.optional()`. Services and repositories take the parsed `z.output` type without fallbacks.
- All database access goes through repository classes. Feature repositories extend
  `PrismaRepository` or `PrismaWriteRepository` from `src/server/persistence/prisma.repository.ts`.
- Repositories expose use-case operations with named `select` contracts, not generic CRUD.
  Selects, filters and orderings live in `server/persistence/<topic>.prisma.ts`, Prisma
  error mapping in `<topic>.errors.ts`. Derive record types from Prisma `GetPayload` plus those
  selects.
- Services depend on the concrete repository. Add repository interfaces only for real
  boundaries (several implementations, external providers).
- Multi-step logic, external API calls and calculations belong in services.
- Use policy functions for access rules shared across transports.

## Handheld and PC reports

Both kinds behave the same for voting, comments, moderation, trust effects, notifications and
approval. That behavior lives once, in the modules under `src/features/reports/`. A service is
written once and gets a store per report kind; only the hardware parts differ. Report rules several
modules use (visibility, vote policy, list filters, caches) live in `src/features/reports/server/`.

Database tests in `tests/database/report-*.test.ts` run each flow for both kinds with
`describe.each`; extend them when a flow changes.

## Mobile API contracts

The mobile app (`Producdevity/EmuReadyAppClosed`, usually checked out next to this repo as
`../EmuReadyApp`) consumes `/api/mobile`.

- Before changing a mobile response or adding a `legacy` select, route, schema or mapper, check
  which fields the app actually reads.
- Don't keep fields only because an old payload had them. Remove unused fields, migrate the
  app, or keep one endpoint with a small superset.
- A legacy contract needs an owner, a reason and a removal path.

## Filters and long lists

- Games, Handheld Reports and PC Reports share one filter system in
  `src/features/reports/browse/`. `shared/address/` is the only code that reads and writes the
  address, `client/filters/useReportFilters` owns changes and analytics, and the column, panels and
  sheet only show them. A new list uses `BrowseLayout`.
- Report a filter change once, through `filterAnalytics`, with the names of the chosen values.
- Large lists never load at once. Give `Autocomplete` or `MultiSelect` a `RemoteOptions` hook, such
  as `useDeviceOptions`. The picker loads the first page when the pointer or the focus reaches the
  field, searches the server when the text changes, and loads the next page near the end of the
  list. Pass the current choice through `selectedOption` or `selectedOptions`, so it stays visible
  when it is not on a loaded page.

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
