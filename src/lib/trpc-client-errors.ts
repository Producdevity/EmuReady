import { isTRPCClientError } from '@trpc/client'
import type { AppRouter } from '@/types/trpc'

const MAX_QUERY_RETRIES = 3
const NOT_FOUND_ERROR_CODE = 'NOT_FOUND'
/** A malformed ID in the address is a bad request. */
const REFUSED_ERROR_CODES = new Set([NOT_FOUND_ERROR_CODE, 'FORBIDDEN', 'BAD_REQUEST'])
const TOO_MANY_REQUESTS_STATUS = 429

export function isTRPCNotFoundError(error: unknown): boolean {
  return isTRPCClientError<AppRouter>(error) && error.data?.code === NOT_FOUND_ERROR_CODE
}

/** The content is gone, not for this user, or never existed. */
export function isRefusedTRPCError(error: unknown): boolean {
  return isTRPCClientError<AppRouter>(error) && REFUSED_ERROR_CODES.has(error.data?.code ?? '')
}

/** The proxy refuses with a plain answer, so only the HTTP status tells. */
function isRefusedByProxy(error: unknown): boolean {
  if (!isTRPCClientError<AppRouter>(error) || error.data) return false
  const response = error.meta?.response
  return response instanceof Response && response.status === TOO_MANY_REQUESTS_STATUS
}

/** Asking again would not help, or would only add to too many requests. */
function isFinalError(error: unknown): boolean {
  return isRefusedTRPCError(error) || isRefusedByProxy(error)
}

export function shouldRetryTRPCQuery(failureCount: number, error: Error): boolean {
  return !isFinalError(error) && failureCount < MAX_QUERY_RETRIES
}

export function getAppErrorData(error: unknown): Record<string, unknown> | null {
  if (!isTRPCClientError<AppRouter>(error)) return null
  return error.data?.appError ?? null
}

/** The message of the server, or null when it did not answer. */
export function getServerAnswer(error: unknown): string | null {
  return isTRPCClientError<AppRouter>(error) && error.data ? error.message : null
}

/** Why a part of a page is missing, in words that tell the user what to do. */
export function getLoadErrorReason(error: unknown): string {
  if (!navigator.onLine) return 'There is no internet connection.'
  if (isRefusedByProxy(error)) {
    return 'Too many requests came from your connection. Wait 3 minutes, then try again.'
  }
  return 'The server did not respond.'
}
