# Project guide

Rules for coding agents and people. [CONTRIBUTING.md](CONTRIBUTING.md) covers setup, tests and pull requests.

## Read before you change

| Change | Document |
| --- | --- |
| Folders, server layers, reports, filters, analytics | [ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| The mobile API | [ARCHITECTURE.md](docs/ARCHITECTURE.md#mobile-api-contracts), [MOBILE_API.md](docs/MOBILE_API.md) |
| Errors | [ERROR_HANDLING.md](docs/ERROR_HANDLING.md) |
| Everything else | [docs](docs/README.md) |

## Limits

- Never deploy, commit or push unless the user asks for that exact action. Fixing a pull request or checking CI is not
  permission to push.
- Don't run `pnpm dev`, `pnpm build`, `pnpm start`, migrations, seeds or data scripts unless the user asks. They only
  ever target the local database from `.env.local`.
- The user reviews data-model changes first. Generate migrations with Prisma, and add SQL by hand (`--create-only`) only
  for what Prisma can't express. Never edit a migration that has been applied.
- Branch from `staging` and target `staging`. Releases merge `staging` into `master`.

## Code

- A Listing is a Handheld Report, a PC Listing is a PC Report. Texts say "Compatibility Report", never "listing". Both
  behave the same and share their code; only the hardware differs.
- Features live in `src/features/<domain>/<module>/` with `shared/`, `server/` and `client/`. Lint enforces the borders.
- Routers only pass data on. Logic goes in services, database access in repositories.
- Use `AppError` and `ResourceError`, and `protectedProcedure`, `adminProcedure` or `permissionProcedure(...)`.
- Validate input with Zod. For ownership use `ctx.session.user.id`, never a user ID from the input. Writes that belong
  together use a transaction.
- No casts that hide a type problem. Derive types from Prisma, Zod and tRPC, and import enums from `@orm`.
- Use the parts in `src/components/ui/`. One component per file, with its props type named `Props`.
- Never send user IDs, emails or comment text to analytics. New tracking needs a consent category and a change of the
  privacy page.
- A comment is rare and short, and says only what the code can't: a limit from outside, a business rule, or the reason
  for a choice that looks wrong. If it explains our own code, fix the code.

## Checks

- Use `pnpm`. `pnpm lint`, `pnpm types`, `pnpm test`, and `pnpm test:db` for database flows. `pnpm check` also changes
  files.
- `pnpm types` needs `DATABASE_URL`: copy `.env.local` into a new worktree.
- Show a bug first, then show it fixed through the real endpoint or page. Say what couldn't be checked.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
