# Error handling

Server code throws typed errors through `AppError` and `ResourceError` in `src/lib/errors.ts`. Both throw a `DomainError` with the right code. The tRPC layer turns it into a `TRPCError` (`src/server/api/trpc-errors.ts`), so routers and services never build either by hand. The error formatter serializes the error and the client reads it back.

## Throwing errors (server)

`src/lib/errors.ts` is the source of truth for every helper, for `ERROR_CODES`, `ERROR_MESSAGES` and `APP_ERROR_CODES`. Add new helpers there.

```typescript
import { AppError, ResourceError } from '@/lib/errors'

if (!user) ResourceError.user.notFound()
if (existing) ResourceError.deviceBrand.alreadyExists(input.name)
if (!allowed) AppError.forbidden()
```

- `AppError` holds generic helpers: `notAuthenticated`, `forbidden`, `notFound`, `conflict`, `badRequest`, `tooManyRequests` and others.
- `ResourceError` groups helpers per resource, such as `ResourceError.game.alreadyExists(...)`.

## Structured error data

To send machine-readable data with an error, pass a plain object as `details`. The error formatter in `src/server/api/trpc.ts` and `src/server/api/mobileContext.ts` exposes it to the client as `data.appError` through `getSerializableAppError` (`src/lib/app-error-cause.ts`).

Only `details` whose `code` is one of `APP_ERROR_CODES` are serialized. Add a new code there first. Keep the fields plain JSON values, with no nested `Error` instances.

```typescript
AppError.conflict('Game already exists', {
  code: APP_ERROR_CODES.GAME_ALREADY_EXISTS,
  existingGameId,
})
```

## Reading errors (client)

Most call sites only show the message:

```typescript
import getErrorMessage from '@/utils/getErrorMessage'

toast.error(getErrorMessage(error))
```

When the client must act on a specific error, read the structured data with `getAppErrorData` (`src/lib/trpc-client-errors.ts`) and branch on `code`. `handleGameCreationError` in `src/app/games/new/search/utils/gameCreationErrors.ts` is the reference: it reports a duplicate game with its existing ID and a submission-limit error with the number of reports needed.

## Key files

| File | Responsibility |
| --- | --- |
| `src/lib/errors.ts` | `DomainError`, `AppError` and `ResourceError` helpers, `ERROR_CODES`, `ERROR_MESSAGES`, `APP_ERROR_CODES` |
| `src/server/api/trpc-errors.ts` | Turns a `DomainError` into a `TRPCError` and logs server errors |
| `src/lib/app-error-cause.ts` | Turns the `details` of an error into a serializable `appError` payload |
| `src/lib/trpc-client-errors.ts` | `getAppErrorData`, `isTRPCNotFoundError`, query retry policy |
| `src/server/api/trpc.ts`, `src/server/api/mobileContext.ts` | `errorFormatter` that attaches `appError` and `zodError` |

Tests that call a service assert the message of the thrown error. Tests that call a procedure can also assert its tRPC `code`.
