# Contributing

Contributions are welcome: bug reports, fixes, missing emulators, devices and hardware, and
improvements to the site and the mobile API.

## Understand what you submit

Be ready to explain every line you add or remove, and why, in your own words. AI assistants
are fine to use: review what they write as you would anyone else's code, and say in the pull
request that you used one. If you can't explain a change yet, open an issue or a draft pull
request and ask; that is a good way to start.

## Issues

Search the [existing issues](https://github.com/Producdevity/EmuReady/issues) first, then use
the matching form: bug report, feature request, or a request for a missing emulator, device,
CPU or GPU.

Report security problems privately to a maintainer on Discord, not in a public issue.

## Local setup

You need Node.js from [`.nvmrc`](.nvmrc), pnpm (`corepack enable pnpm`), PostgreSQL and a Clerk
development instance.

```bash
pnpm install
cp .env.example .env.local
pnpm db:migrate:dev
pnpm db:generate
pnpm db:seed
pnpm dev
```

[`.env.example`](.env.example) lists every environment variable.
[docs/DEVELOPMENT_SETUP.md](docs/DEVELOPMENT_SETUP.md), [docs/DOCKER.md](docs/DOCKER.md) and
[docs/AUTHENTICATION_SETUP.md](docs/AUTHENTICATION_SETUP.md) cover the setup variants.

## Pull requests

- Branch from `staging` and target `staging`. `master` only receives release merges from
  `staging`.
- Keep each pull request to one change a reviewer can read line by line. Keep related changes
  together and unrelated ones apart.
- Fix a reported problem or a clear gap. For larger features, open an issue first to agree on
  the approach before building it.
- Follow the surrounding code and the rules in [AGENTS.md](AGENTS.md). It is written for coding
  agents, but its architecture and code rules apply to everyone.
- Add or update a test for each behaviour you change.
- Say in your own words what the change does and how you tested it. Add screenshots for UI
  changes.
- Schema changes need a Prisma migration created with `pnpm db:migrate:create`. Never edit an
  existing migration.

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/).

## Testing

```bash
pnpm lint
pnpm types
pnpm test
```

The pre-push hook runs lint and types, plus the tests your commits affect (the whole suite when
a shared file such as `package.json` or the test setup changed). `pnpm types` generates the
Prisma client and TypedSQL, which needs a `DATABASE_URL`. For routing, authentication,
moderation or other browser flows, also run the Playwright tests (`pnpm test:e2e:ci`, see
[docs/E2E_TESTING_SETUP.md](docs/E2E_TESTING_SETUP.md)). CI runs lint, types, unit tests, a
mobile API docs check and a production build.

## Code style

Lint (`oxlint.config.ts`) enforces most of these. Fix what it reports; comments that switch a
check off are themselves a lint error. Git hooks reject AI credit trailers in commit messages
and AI tool names in branch names.

- No `any`, `z.any()`, `@ts-ignore`, `@ts-expect-error`, disable comments or casts that hide a
  type problem.
- Use enum values from `@orm`, not string literals.
- Prefer top-level function declarations.
- Name component props `Props` and use `props.foo` instead of destructuring in the signature
  ([why](https://medium.com/@Producdevity/destructuring-props-in-react-the-quiet-problem-that-keeps-growing-c58ab3bf2ce2)).
- File names: components in `PascalCase.tsx`, hooks in `useThing.ts`, feature-module files as
  `<name>.<role>.ts` (`bookmark.repository.ts`, `bookmarks.router.ts`).
- User-facing text says "Compatibility Report", "Handheld Report" or "PC Report", never
  "listing".

## Comments

Write a comment only for a constraint the code can't show and we don't control: an external
API's behaviour, a platform limit, a legal requirement. Put it on the line it explains.

If a comment explains our own code, change the code instead: a clearer name, a smaller
function, or a test that pins the behaviour. A comment that excuses a workaround, an odd name
or an inconsistency means the code needs fixing. If it can't be fixed now, file a Linear issue
and write `TODO(EMU-123): ...`. Lint rejects a TODO without an issue, and CI lists every
comment a pull request adds.

Bad, the comment restates the code:

```ts
// Map schema sort fields to Prisma orderBy
```

Bad, the comment excuses code we could fix:

```ts
// For now return success, the model doesn't exist yet
```

Good, the comment states an external fact:

```ts
// Clerk may already have deleted the identity on a previous attempt.
```

## Documentation

Docs live in [`docs/`](docs/README.md). Extend an existing guide before adding a new one, and
update affected docs in the same pull request as the change. Test results, rollout notes and
review screenshots belong in the pull request, not in the repository.

## License

Contributions are licensed under the GNU General Public License v3.0 or later, like the rest
of the project.
