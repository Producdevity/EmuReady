# CORS and origin checks

`src/lib/cors.ts` builds the list of allowed origins and the CORS response headers. `src/proxy.ts` enforces the list on `/api/trpc/*` and `/api/mobile/trpc/*`. A rejected request gets `403` with `Access denied. Invalid origin.`

## Allowed origins

`getAllowedOrigins()` combines these sources:

| Source | Origins |
| --- | --- |
| `NEXT_PUBLIC_ALLOWED_ORIGINS` or `ALLOWED_ORIGINS` (comma-separated) | Your own list. When set, it replaces the default base list. |
| Default, outside local and test environments | `https://emuready.com`, `https://www.emuready.com`, `https://dev.emuready.com`, `https://staging.emuready.com` |
| Default, in local and test environments (`NEXT_PUBLIC_APP_ENV` is `local` or `test`, or a development or test build) | `http://localhost:3000`, `http://localhost:3001`, `http://127.0.0.1:3000` |
| Always | Partner sites `https://eden-emu.dev`, `https://eden-emulator-github-io.vercel.app`, `https://retrocatalog.com`, `https://steamuready.com`; `capacitor://localhost`; `ionic://localhost` |
| `NEXT_PUBLIC_APP_URL`, when set | That URL |

Outside local and test environments the four production origins are always added, even when you set your own list. The localhost origins are also added when `CI=true`.

To allow another site, add it to the environment variable. Include the protocol, leave out the trailing slash:

```bash
NEXT_PUBLIC_ALLOWED_ORIGINS="https://abc123.ngrok.io,https://partner.example.com"
```

## What the proxy checks

For `/api/trpc/*` and `/api/mobile/trpc/*`:

1. Requests are rate limited per client (100 per 3 minutes, counted per server process). Over the limit returns `429`.
2. The request needs an `Origin` or `Referer` that is same-origin or in the allowed list.
3. A request with neither header passes only if `x-api-key` equals `INTERNAL_API_KEY`.
4. Mobile tRPC paths skip step 3. A request without `Origin` and `Referer`, as sent by native apps, is allowed. A request that has either header must still pass step 2.

Automated test runs (`NEXT_PUBLIC_APP_ENV=test` or `PLAYWRIGHT_TEST=true`) skip the origin check.

`getCORSHeaders()` adds the `Access-Control-*` headers on the `/api/mobile/trpc` and `/api/mobile/auth` routes. It echoes the request origin when allowed and returns `null` otherwise.

## Server-to-server calls

Set `INTERNAL_API_KEY` on the server and send it in the `x-api-key` header, without an `Origin` or `Referer` header:

```bash
curl -H "x-api-key: $INTERNAL_API_KEY" "https://<host>/api/trpc/<procedure>"
```

Keep the key secret and rotate it when it leaks.

## Troubleshooting

- `Access denied. Invalid origin.`: the request origin is not in the list. Add it to `NEXT_PUBLIC_ALLOWED_ORIGINS` and restart.
- Partner site blocked: check `PARTNER_ORIGINS` in `src/lib/cors.ts`, or add the site through the environment variable.
- Test an origin locally:

  ```bash
  curl -i -H "Origin: https://eden-emu.dev" http://localhost:3000/api/mobile/trpc/<procedure>
  ```

  An allowed origin comes back in `Access-Control-Allow-Origin`.
