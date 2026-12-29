# Container images

After CI passes on `staging` or `master`, the **Container image** workflow builds the image on
GitHub runners, publishes it to private GHCR and deploys its digest through Coolify: `staging` to
staging, `master` to production. A manual run builds without publishing unless `publish` is set.

## GitHub environments

Each environment (`container-staging`, `container-production`) is restricted to its branch and
needs:

- `CONTAINER_PUBLIC_BUILD_ENV`: a **variable**, not a secret (the workflow reads `vars`), holding
  a JSON object of public build arguments. The URL, app environment and Clerk publishable key must
  match the values pinned in `scripts/container-build-config.ts`. Never put secrets in it: public
  settings are baked into the image.
- `COOLIFY_APPLICATION_UUID`: a variable.
- `COOLIFY_TOKEN`: a secret. A team-scoped token with `read`, `write` and `deploy`, without
  `root`, `read:sensitive` or `write:sensitive`. Rotate it before it expires.

The repository secret `SENTRY_AUTH_TOKEN` uploads source maps. Without it the image still builds,
with minified stack traces in Sentry.

## Coolify

- Use the Docker Image build pack and disable source auto-deployment.
- Disable runtime overrides for `APP_VERSION` and `NEXT_BUILD_ID`: the image sets them.
- Give every deployment server a pull-only GHCR credential (`read:packages`) and rotate it before
  it expires.
- Set a memory limit on each application, so an overrun restarts that container instead of
  triggering the host OOM killer.

## Schema changes

A deployment stops when the migrations differ from the live deployment's commit. CI checks that they
produce exactly `schema.prisma` (`pnpm db:migrate:check`), so a schema change always needs one.

To release a migration: take and verify a backup, get explicit approval, build the same-commit
`migrator` target off the application VPS and follow
[Self-hosting](SELF_HOSTING.md#build-and-release-contract).
After the migration is verified, set the environment variable `CONTAINER_APPROVED_SCHEMA_DIGEST`
to the output of:

```sh
GITHUB_SHA="$(git rev-parse HEAD)" node scripts/container-deploy.ts --schema-digest
```

The approval covers only those exact migrations.

Release a migration that drops a column only after the version that no longer uses the column runs
in production. The running version keeps serving during the migration, and a rollback past that
version fails.

A failed migration blocks later ones. Check that it changed nothing, fix the cause, then run
`prisma migrate resolve --rolled-back <migration>` and `prisma migrate deploy` again.

## Failed releases

Coolify keeps the previous container when the new one fails readiness. Coolify can still point at
the new digest after a failed request, so check the deployment in Coolify before restoring the
previous image that the workflow printed. The workflow never rolls back or changes the database.

## Production promotions

When `master` has production fixes that `staging` lacks, branch from `master` and merge the
reviewed `staging` revision into it. Resolve conflicts without reverting production dependencies
or schema. Run CI on the result before merging into `master`; production always gets a new image
built with `container-production` settings.
