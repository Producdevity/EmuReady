# Docker development

Docker runs the app, a local PostgreSQL 15 database and Prisma Studio, with hot reload. It never connects to a remote database. The services are defined in `docker-compose.yml` and managed through `scripts/docker-dev.sh`.

## Start

1. Install Docker and make sure it is running.
2. Create the env file. The script's built-in copy step looks for a file that does not exist, so do it yourself:

   ```bash
   cp .env.docker.example .env.docker
   ```

3. Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` in `.env.docker`. Use a Clerk development instance.
4. Start everything:

   ```bash
   ./scripts/docker-dev.sh
   ```

On start the app container applies migrations (`prisma migrate deploy`), generates the Prisma client, seeds the database on the first run only, and starts `pnpm dev`.

| Service | URL |
| --- | --- |
| App | http://localhost:3000 |
| Prisma Studio | http://localhost:5555 |
| pgAdmin (optional) | http://localhost:5050 |
| PostgreSQL | localhost:5432, database `emuready_dev`, user `emuready` |

Seeded accounts and their password are defined in `prisma/seeders/usersSeeder.ts`.

## Optional configuration

Set these in `.env.docker` only for the features that need them:

- `RAWG_API_KEY`, `THE_GAMES_DB_API_KEY`: game data and images.
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_UPLOADS_BUCKET`, `R2_UPLOADS_PUBLIC_BASE_URL`, `NEXT_PUBLIC_R2_UPLOADS_PUBLIC_BASE_URL`: user uploads. Use a non-production bucket and scoped credentials. Without them, upload operations fail and nothing is written locally.
- `CLERK_WEBHOOK_SECRET`, `TUNNEL_TOKEN`: webhooks, see below.

## Commands

```bash
./scripts/docker-dev.sh start        # default
./scripts/docker-dev.sh restart      # restart the app only
./scripts/docker-dev.sh rebuild      # rebuild the app image after dependency changes
./scripts/docker-dev.sh stop
./scripts/docker-dev.sh status
./scripts/docker-dev.sh logs [app|postgres|prisma-studio]
./scripts/docker-dev.sh migrate      # prisma migrate dev, then db:generate
./scripts/docker-dev.sh seed         # seed manually
./scripts/docker-dev.sh reseed       # clear the seeded flag and seed again
./scripts/docker-dev.sh reset-db     # prisma migrate reset; destructive
./scripts/docker-dev.sh db-admin     # start pgAdmin
./scripts/docker-dev.sh clean        # remove containers and volumes, including data
./scripts/docker-dev.sh webhooks     # start with the Cloudflare tunnel
```

`reset-db` and `clean` ask for confirmation. `clean` also runs `docker system prune -f`.

Run project commands inside the app container:

```bash
docker exec emuready-app pnpm test
docker exec -it emuready-app sh
```

## Webhooks

Clerk webhooks need a public URL. The `webhooks` command starts a `cloudflared` container that runs the tunnel `emuready-tunnel` with `TUNNEL_TOKEN`.

1. Create a Cloudflare tunnel named `emuready-tunnel` and copy its token into `.env.docker` as `TUNNEL_TOKEN`.
2. In Cloudflare, route a public hostname to `http://app:3000`.
3. Add the Clerk endpoint `https://<hostname>/api/webhooks/clerk` for `user.created`, `user.updated` and `user.deleted`, and copy its signing secret into `.env.docker` as `CLERK_WEBHOOK_SECRET`.
4. Run `./scripts/docker-dev.sh webhooks`.

See [Authentication setup](AUTHENTICATION_SETUP.md) and [Webhook troubleshooting](WEBHOOK_TROUBLESHOOTING.md).

## Troubleshooting

- Port 3000 in use: stop the other process, or change the port mapping in `docker-compose.yml`.
- Database not ready: `docker compose ps`, then `./scripts/docker-dev.sh logs postgres`.
- Broken env file: delete `.env.docker` and copy the example again.
- Start from scratch: `./scripts/docker-dev.sh clean`, then start again.

The Docker database is separate from the one used by `pnpm dev` outside Docker. For setup without Docker, see [Development setup](DEVELOPMENT_SETUP.md).
