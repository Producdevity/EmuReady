# Webhook troubleshooting

Use this when a user exists in Clerk but not in the database. The handler is `src/app/api/webhooks/clerk/route.ts`. It handles `user.created`, `user.updated` and `user.deleted`, and ignores other event types.

## Check first

1. `CLERK_WEBHOOK_SECRET` is set in the environment the server runs in.
2. The Clerk dashboard (Webhooks) has an active endpoint `https://<host>/api/webhooks/clerk` subscribed to the three events. Its delivery log shows the response status for each attempt.
3. The host is reachable from the internet. For local work, use a tunnel; see [Authentication setup](AUTHENTICATION_SETUP.md).
4. The server log shows the errors below.

## Responses and log messages

| Response | Log message | Cause and fix |
| --- | --- | --- |
| 500 `Missing webhook secret` | `Missing CLERK_WEBHOOK_SECRET environment variable` | Copy the endpoint's signing secret (`whsec_...`) from the Clerk dashboard into `CLERK_WEBHOOK_SECRET` and restart. |
| 400 `Invalid signature` | `Error verifying webhook` | The secret does not match the endpoint, has extra characters, or the request did not come from Clerk. Check the secret of this exact endpoint. |
| 500 `Internal error` | `Error handling webhook <type>` | The handler threw. Read the logged error. Clerk retries failed deliveries. |
| 500 `Internal error` | `Failed to create user in database` | The insert failed. Check the database connection and that migrations are applied (`pnpm db:migrate:status`). |
| 200 | `No primary email found for user` | The Clerk user has no email address, so no database user is created. |

`user.created` loads the user from the Clerk API, so `CLERK_SECRET_KEY` must be valid. If Clerk no longer has the user, the event is skipped.

## Test a webhook

- In the Clerk dashboard, open the endpoint and send a test event.
- Or sign up with a new email in a private window and check the server log and the `User` table.
