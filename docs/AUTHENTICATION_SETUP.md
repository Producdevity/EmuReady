# Authentication setup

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

For the Docker setup, see [Docker development](DOCKER.md).

### Configure Clerk

In the Clerk dashboard under Webhooks:

1. Add the endpoint `https://<tunnel-host>/api/webhooks/clerk`.
2. Subscribe to `user.created`, `user.updated` and `user.deleted`.
3. Copy the signing secret into your env file as `CLERK_WEBHOOK_SECRET`, then restart the dev server.

If users are missing in the database, see [Webhook troubleshooting](WEBHOOK_TROUBLESHOOTING.md).
