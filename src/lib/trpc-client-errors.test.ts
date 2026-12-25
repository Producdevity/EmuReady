import { TRPCClientError } from '@trpc/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getLoadErrorReason,
  isRefusedTRPCError,
  isTRPCNotFoundError,
  shouldRetryTRPCQuery,
} from './trpc-client-errors'
import type { AppRouter } from '@/types/trpc'

const ERRORS = {
  NOT_FOUND: { code: -32004, httpStatus: 404 },
  BAD_REQUEST: { code: -32600, httpStatus: 400 },
  FORBIDDEN: { code: -32003, httpStatus: 403 },
  INTERNAL_SERVER_ERROR: { code: -32603, httpStatus: 500 },
} as const

function createTRPCError(code: keyof typeof ERRORS): TRPCClientError<AppRouter> {
  return new TRPCClientError<AppRouter>('Request failed', {
    result: {
      error: {
        message: 'Request failed',
        code: ERRORS[code].code,
        data: {
          code,
          httpStatus: ERRORS[code].httpStatus,
          path: 'test.procedure',
          appError: null,
          zodError: null,
        },
      },
    },
  })
}

/** What the client makes of the plain answer the proxy gives to too many requests. */
function createRefusalByProxy() {
  return new TRPCClientError<AppRouter>('Unknown error', {
    meta: { response: new Response(null, { status: 429 }) },
  })
}

describe('tRPC client error helpers', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('detects tRPC NOT_FOUND errors', () => {
    expect(isTRPCNotFoundError(createTRPCError('NOT_FOUND'))).toBe(true)
    expect(isTRPCNotFoundError(createTRPCError('INTERNAL_SERVER_ERROR'))).toBe(false)
    expect(isTRPCNotFoundError(new Error('plain error'))).toBe(false)
  })

  it('does not retry an answer that stays the same', () => {
    expect(shouldRetryTRPCQuery(0, createTRPCError('NOT_FOUND'))).toBe(false)
    expect(shouldRetryTRPCQuery(0, createTRPCError('FORBIDDEN'))).toBe(false)
    expect(shouldRetryTRPCQuery(0, createTRPCError('BAD_REQUEST'))).toBe(false)
  })

  it('does not repeat a request that was one too many', () => {
    expect(shouldRetryTRPCQuery(0, createRefusalByProxy())).toBe(false)
  })

  it('tells missing content from a server that failed', () => {
    expect(isRefusedTRPCError(createTRPCError('NOT_FOUND'))).toBe(true)
    expect(isRefusedTRPCError(createTRPCError('INTERNAL_SERVER_ERROR'))).toBe(false)
    expect(isRefusedTRPCError(createRefusalByProxy())).toBe(false)
  })

  it('says why a part of a page is missing', () => {
    expect(getLoadErrorReason(createTRPCError('INTERNAL_SERVER_ERROR'))).toBe(
      'The server did not respond.',
    )
    expect(getLoadErrorReason(createRefusalByProxy())).toContain('Wait 3 minutes')

    vi.stubGlobal('navigator', { onLine: false })
    expect(getLoadErrorReason(createRefusalByProxy())).toBe('There is no internet connection.')
  })

  it('keeps the default three-attempt retry policy for retryable errors', () => {
    const error = createTRPCError('INTERNAL_SERVER_ERROR')

    expect(shouldRetryTRPCQuery(0, error)).toBe(true)
    expect(shouldRetryTRPCQuery(2, error)).toBe(true)
    expect(shouldRetryTRPCQuery(3, error)).toBe(false)
  })
})
