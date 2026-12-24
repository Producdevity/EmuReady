# Contributing

Contributions are welcome: bug reports, fixes, missing emulators, devices and hardware, and
improvements to the site and the mobile API.

## Understand what you submit

Be ready to explain every line you add or remove, and why, in your own words. AI assistants are
fine to use: review what they write as you would anyone else's code, and say in the pull
request that you used one, not in the commit message (a commit hook refuses AI credits). If you
can't explain a change yet, open an issue or a draft pull request and ask; that is a good way
to start.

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

| Kind                 | Where                                                                        | Runs with          |
| -------------------- | ---------------------------------------------------------------------------- | ------------------ |
| Unit                 | `src/**/<file>.test.ts(x)`, next to the file it tests                        | `pnpm test`        |
| Database             | `tests/database/<flow>.test.ts`, shared data in `<domain>.fixtures.ts`       | `pnpm test:db`     |
| Browser (Playwright) | `tests/<flow>.spec.ts`, helpers in `tests/helpers/`, pages in `tests/pages/` | `pnpm test:e2e:ci` |

Test data shared by a feature's unit tests goes in that feature's `tests/fixtures.ts`.
`pnpm test:db` needs a local Postgres database named `emuready_test`; the setup refuses any
other. Browser tests are described in [docs/E2E_TESTING_SETUP.md](docs/E2E_TESTING_SETUP.md).

The pre-push hook runs lint, types and the unused code check (`pnpm knip`), plus the unit tests
your commits affect (the whole suite when a shared file such as `package.json` or the test setup
changed). `pnpm types` generates the Prisma client and TypedSQL, which needs a `DATABASE_URL`.
CI runs the same checks, all unit, database and browser tests, a mobile API docs check and a
production build.

## Code style

Lint (`oxlint.config.ts`) enforces most rules. Fix what it reports; comments that switch a
check off are themselves a lint error. Lint can't check these:

- No casts that hide a type problem.
- Use enum values from `@orm`, not string literals.
- One component per file, with its props type named `Props`.
- File names: components in `PascalCase.tsx`, hooks in `useThing.ts`, feature-module files as
  `<name>.<role>.ts` (`bookmark.repository.ts`, `bookmarks.router.ts`). Prisma selects and
  filters go in `server/persistence/<topic>.prisma.ts`; lint checks that one.
- User-facing text says "Compatibility Report", "Handheld Report" or "PC Report", never
  "listing".

## Comments

Keep comments rare and short. Write one only for what the code can't show: an outside
constraint such as an API's behaviour or a platform limit, a business rule, or the reason a
deliberate choice looks wrong at first sight. Don't describe what the code does.

If a comment would explain a workaround or an odd name in our own code, fix the code instead.
If that has to wait, open an issue and write `TODO(#123): ...`; lint rejects a TODO without an
issue.

`pnpm comments:added` lists the comments your branch adds. CI writes the same list to the summary
of each pull request's run.

## Documentation

Docs live in [`docs/`](docs/README.md). Extend an existing guide before adding a new one, and
update affected docs in the same pull request as the change. Test results, rollout notes and
review screenshots belong in the pull request, not in the repository.

## License

Contributions are licensed under the GNU General Public License v3.0 or later, like the rest
of the project.
