# Browser tests (Playwright)

Browser tests live in `tests/` and run through `playwright.config.ts`.

```bash
pnpm test:e2e      # interactive Playwright UI
pnpm test:e2e:ci   # headless, as CI runs it
```

## Setup

1. Install the browser: `pnpm exec playwright install chromium`.
2. Copy `.env.test.example` to `.env.test.local` and fill in `DATABASE_URL`, `DATABASE_DIRECT_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`. The config loads `.env.test.local`, then `.env.test`.
3. Point `DATABASE_URL` at a local database with migrations applied and seeded data. See [Development setup](DEVELOPMENT_SETUP.md). The tests sign in as seeded users and fail if their roles are wrong.

The config sets `NEXT_PUBLIC_APP_ENV=test` and `PLAYWRIGHT_TEST=true` for the server, and turns off analytics, Sentry and the cookie banner.

## How a run works

- Playwright starts the app with `pnpm build && pnpm start` on port 3000 (only `pnpm start` on GitHub Actions). It reuses a running server outside CI.
- To test an app that is already running, set `PW_BASE_URL`. To skip starting a server, set `PWTEST_SKIP_WEBSERVER`.
- The global setup (`tests/global.setup.ts`) initializes Clerk testing. `PWTEST_SKIP_CLERK_SETUP=1` skips it.
- Projects run in order: `setup` (`tests/auth.setup.ts` signs in seeded users and stores their sessions in `tests/.auth/`, which is gitignored), then `data-setup` (creates the data other tests need), then `chromium` (the `*.spec.ts` files).
- Tests run with one worker and one retry.

## Layout

```
tests/
  helpers/      shared test utilities
  pages/        page objects
  database/     database tests, run by vitest.database.config.mts instead of Playwright
  *.spec.ts     browser tests
```

## Running part of the suite

```bash
pnpm exec playwright test tests/navigation.spec.ts
pnpm exec playwright test -g "should display"
```

## Troubleshooting

- Port 3000 in use: stop the other server, or set `PW_BASE_URL`.
- Timeouts: rebuild with `pnpm build` so the server runs current code.
- Sign-in fails: check that the database is seeded and that the Clerk keys belong to the Clerk app used by the seed.
