# Development Setup

## Local App

1. Copy `.env.example` to `.env.local` and fill in the database and Clerk values.
2. Install [pnpm](https://pnpm.io/installation), then the dependencies with `pnpm install`.
3. Apply migrations with `pnpm db:migrate:dev`.
4. Generate the Prisma client and typed SQL with `pnpm db:generate`.
5. Seed local data with `pnpm db:seed`.
6. Start the app with `pnpm dev`.

The seed script reconciles Clerk users and database users. The canonical seeded account list and password live in `prisma/seeders/usersSeeder.ts`. The password is public, so the script refuses to create these accounts with a live Clerk key.

The seed script only runs on a local database (`localhost`, `127.0.0.1`, `[::1]` or the Docker host `postgres`). To seed a hosted development database, set `SEED_REMOTE_DATABASE` to the `user@host:port/database` that the refusal message prints. Never seed production.

## Webhooks

Seeded users do not need webhooks. To work on the Clerk webhook itself, see [Authentication and webhook setup](AUTHENTICATION_SETUP.md#webhooks-in-local-development).

## Environment

Use `.env.example` as the source for supported local environment variables. The common required values are:

```env
DATABASE_URL=...
DATABASE_DIRECT_URL=...
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=...
CLERK_SECRET_KEY=...
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

External provider keys such as `RAWG_API_KEY`, `THE_GAMES_DB_API_KEY`, and Cloudflare Turnstile keys are only needed for the features that call those services.

## Troubleshooting

- If seeded login fails, rerun `pnpm db:seed` and confirm the Clerk keys point at the same Clerk app used by the seeder.
- If an admin role changed directly in the database, use the admin role sync endpoint or rerun the relevant seed/setup flow so Clerk metadata matches the database.
