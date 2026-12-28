import { TRPCError } from '@trpc/server'
import { getHTTPStatusCodeFromError } from '@trpc/server/http'
import { DomainError } from '@/lib/errors'
import { logger } from '@/lib/logger'

type ProcedureResult = { ok: true } | { ok: false; error: TRPCError }

export function toTRPCError(error: DomainError): TRPCError {
  const errorCause = error.cause instanceof DomainError ? toTRPCError(error.cause) : error.cause
  const trpcError = new TRPCError({
    code: error.kind,
    message: error.message,
    cause: error.details ?? errorCause,
  })
  trpcError.stack = error.stack
  return trpcError
}

export function throwDomainErrorAsTRPCError<Result extends ProcedureResult>(
  result: Result,
): Result {
  // tRPC never rejects next(): it wraps what a procedure throws as the cause of a 500 TRPCError.
  if (!result.ok && result.error.cause instanceof DomainError) {
    throw toTRPCError(result.error.cause)
  }
  return result
}

export async function withTRPCErrors<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    throw error instanceof DomainError ? toTRPCError(error) : error
  }
}

export function reportTRPCError(error: TRPCError, path: string | undefined): void {
  if (getHTTPStatusCodeFromError(error) < 500) {
    if (process.env.NODE_ENV === 'development') {
      console.error(`tRPC failed on ${path ?? '<no-path>'}: ${error.message}`)
    }
    return
  }

  logger.error('[tRPC] Server error', error.cause ?? error, {
    procedure: path ?? '<unknown>',
    code: error.code,
  })
}
