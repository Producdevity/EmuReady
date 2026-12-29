# Authentication and webhook setup

EmuReady uses Clerk. Set these in `.env.local` (or `.env.docker` for the Docker setup):

```dotenv
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
```

Use a Clerk development instance. Never commit keys.

## Webhooks in local development

The Clerk webhook at `/api/webhooks/clerk` creates, updates and deletes database users. You only need it when working on webhook behavior. Seeded users do not need it.

Clerk must reach your machine, so expose the dev server through a tunnel.

### ngrok

```bash
pnpm dev
ngrok http 3000
```

Use the HTTPS forwarding URL as the host in the Clerk endpoint. The URL changes on every start unless you have a reserved domain.

### Cloudflare Tunnel

Needs a Cloudflare account with a domain and [`cloudflared`](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/).

```bash
cloudflared tunnel login
cloudflared tunnel create <tunnel-name>
cloudflared tunnel route dns <tunnel-name> <subdomain.your-domain.com>
```

Create `~/.cloudflared/config.yml`:

```yaml
tunnel: <tunnel-name>
credentials-file: ~/.cloudflared/<tunnel-id>.json

ingress:
  - hostname: <subdomain.your-domain.com>
    service: http://localhost:3000
  - service: http_status:404
```

Then run `pnpm dev` and `cloudflared tunnel run <tunnel-name>`.

The Docker setup has its own tunnel; see [Docker development](DOCKER.md#webhooks).

### Configure Clerk

In the Clerk dashboard under Webhooks:

1. Add the endpoint `https://<tunnel-host>/api/webhooks/clerk`.
2. Subscribe to `user.created`, `user.updated` and `user.deleted`.
3. Copy the signing secret into your env file as `CLERK_WEBHOOK_SECRET`, then restart the dev server.

To test it, send a test event from the endpoint's page in the Clerk dashboard.

## A user exists in Clerk but not in the database

The endpoint's delivery log in the Clerk dashboard shows the response to each attempt. The handler is `src/app/api/webhooks/clerk/route.ts`.

| Response | Log message | Cause and fix |
| --- | --- | --- |
| 500 `Missing webhook secret` | `Missing CLERK_WEBHOOK_SECRET environment variable` | Copy the endpoint's signing secret (`whsec_...`) from the Clerk dashboard into `CLERK_WEBHOOK_SECRET` and restart. |
| 400 `Invalid signature` | `Error verifying webhook` | The secret does not match the endpoint, has extra characters, or the request did not come from Clerk. Check the secret of this exact endpoint. |
| 500 `Internal error` | `Error handling webhook <type>` | The handler threw. Read the logged error. Clerk retries failed deliveries. |
| 500 `Internal error` | `Failed to create user in database` | The insert failed. Check the database connection and that migrations are applied (`pnpm db:migrate:status`). |
| 200 | `No primary email found for user` | The Clerk user has no email address, so no database user is created. |

`user.created` loads the user from the Clerk API, so `CLERK_SECRET_KEY` must be valid. If Clerk no longer has the user, the event is skipped.
