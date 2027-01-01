import { TRPCError } from '@trpc/server'
import { fetchRequestHandler } from '@trpc/server/adapters/fetch'
import { getHTTPStatusCodeFromError } from '@trpc/server/http'
import superjson from 'superjson'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as z from 'zod'
import {
  APP_ERROR_CODES,
  AppError,
  DomainError,
  ERROR_CODES,
  ERROR_HTTP_STATUS,
  type ErrorCode,
  ResourceError,
} from '@/lib/errors'
import { prisma } from '@/server/db'
import { admitMobileRequest } from './mobile-client'
import {
  createMobileTRPCFetchContext,
  createMobileTRPCRouter,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from './mobileContext'
import {
  createAppRouterTRPCContext,
  createTRPCRouter,
  permissionProcedure,
  protectedProcedure,
  publicProcedure,
} from './trpc'
import { reportTRPCError, toTRPCError } from './trpc-errors'

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  loggerError: vi.fn(),
  authorizeApiKey: vi.fn(),
  consumeRequest: vi.fn(),
  failure: vi.fn(),
}))
vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }))
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.loggerError } }))
vi.mock('@/server/db', () => ({ prisma: {} }))
vi.mock('@/server/services/api-access.service', () => ({
  hasOwnQuota: () => true,
  createApiAccessService: () => ({
    authorize: mocks.authorizeApiKey,
    consumeRequest: mocks.consumeRequest,
  }),
}))

const inputSchema = z.object({ id: z.string() })
const outputSchema = z.object({ id: z.string() })

const webInner = createTRPCRouter({ fail: publicProcedure.query(() => mocks.failure()) })
const mobileInner = createMobileTRPCRouter({
  fail: mobilePublicProcedure.query(() => mocks.failure()),
})

const webRouter = createTRPCRouter({
  fail: publicProcedure.query(() => mocks.failure()),
  signedIn: protectedProcedure.query(() => 'ok'),
  permitted: permissionProcedure('reports.review').query(() => 'ok'),
  input: publicProcedure.input(inputSchema).query(() => 'ok'),
  output: publicProcedure.output(outputSchema).query(() => mocks.failure()),
  nested: publicProcedure.query(({ ctx }) => webInner.createCaller(ctx).fail()),
})
const mobileRouter = createMobileTRPCRouter({
  fail: mobilePublicProcedure.query(() => mocks.failure()),
  signedIn: mobileProtectedProcedure.query(() => 'ok'),
  input: mobilePublicProcedure.input(inputSchema).query(() => 'ok'),
  output: mobilePublicProcedure.output(outputSchema).query(() => mocks.failure()),
  nested: mobilePublicProcedure.query(({ ctx }) => mobileInner.createCaller(ctx).fail()),
})

const ResponseSchema = z.object({ error: z.unknown() })

async function readError(response: Response) {
  const body = ResponseSchema.parse(await response.json())
  const error = z
    .object({ json: z.unknown(), meta: z.unknown().optional() })
    .transform((value) => superjson.parse<unknown>(JSON.stringify(value)))
    .parse(body.error)
  return { status: response.status, error }
}

async function requestWeb(path: string) {
  return readError(
    await fetchRequestHandler({
      endpoint: '/api/trpc',
      req: new Request(`https://example.test/api/trpc/${path}`),
      router: webRouter,
      createContext: createAppRouterTRPCContext,
      onError: (options) => reportTRPCError(options.error, options.path),
    }),
  )
}

async function requestMobile(path: string, headers?: HeadersInit) {
  return readError(
    await fetchRequestHandler({
      endpoint: '/api/mobile/trpc',
      req: new Request(`https://example.test/api/mobile/trpc/${path}`, { headers }),
      router: mobileRouter,
      createContext: async (options) =>
        createMobileTRPCFetchContext(
          options,
          (await admitMobileRequest(options.req.headers)).client,
        ),
      onError: (options) => reportTRPCError(options.error, options.path),
    }),
  )
}

function throwing(error: Error) {
  mocks.failure.mockImplementation(() => {
    throw error
  })
}

function captureDomainError(operation: () => never): DomainError {
  try {
    return operation()
  } catch (error) {
    if (error instanceof DomainError) return error
    throw error
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  mocks.auth.mockResolvedValue({ userId: null })
})

describe.each([
  { api: 'web', request: requestWeb },
  { api: 'mobile', request: requestMobile },
])('$api API errors', ({ request }) => {
  it.each(Object.values(ERROR_CODES))('answers %s with its own status', async (kind) => {
    mocks.failure.mockImplementation(() => AppError.custom(kind, 'Reason'))

    const response = await request('fail')

    expect(response).toMatchObject({
      status: ERROR_HTTP_STATUS[kind],
      error: {
        message: 'Reason',
        data: { code: kind, httpStatus: ERROR_HTTP_STATUS[kind], path: 'fail', appError: null },
      },
    })
    expect(mocks.loggerError).toHaveBeenCalledTimes(kind === 'INTERNAL_SERVER_ERROR' ? 1 : 0)
  })

  it('answers exactly as if the TRPCError had been thrown directly', async () => {
    const error = captureDomainError(() =>
      ResourceError.game.alreadyExists('Tetris', 'Game Boy', 'game-1'),
    )
    const direct = new TRPCError({
      code: error.kind,
      message: error.message,
      cause: error.details,
    })
    direct.stack = error.stack

    throwing(direct)
    const expected = await request('fail')
    throwing(error)

    expect(await request('fail')).toEqual(expected)
    expect(expected.error).toMatchObject({
      data: {
        appError: {
          code: APP_ERROR_CODES.GAME_ALREADY_EXISTS,
          existingGameId: 'game-1',
          existingGameTitle: 'Tetris',
          systemName: 'Game Boy',
        },
      },
    })
  })

  it('reports the original failure and keeps it from the client', async () => {
    const cause = Object.assign(new Error('Column missing'), { code: 'P2022' })
    mocks.failure.mockImplementation(() => AppError.databaseError('saving', cause))

    expect(await request('fail')).toMatchObject({
      status: 500,
      error: { message: 'Database error during saving', data: { appError: null } },
    })
    expect(mocks.loggerError).toHaveBeenCalledExactlyOnceWith('[tRPC] Server error', cause, {
      procedure: 'fail',
      code: 'INTERNAL_SERVER_ERROR',
    })
  })

  it('keeps an unknown error an internal server error', async () => {
    const error = new Error('Provider unavailable')
    throwing(error)

    expect(await request('fail')).toMatchObject({
      status: 500,
      error: { message: 'Provider unavailable', data: { code: 'INTERNAL_SERVER_ERROR' } },
    })
    expect(mocks.loggerError).toHaveBeenCalledExactlyOnceWith(
      '[tRPC] Server error',
      error,
      expect.anything(),
    )
  })

  it('converts an error thrown by the sign-in middleware', async () => {
    expect(await request('signedIn')).toMatchObject({
      status: 401,
      error: {
        message: 'You must be logged in to perform this action',
        data: { code: 'UNAUTHORIZED' },
      },
    })
  })

  it('converts an error behind an output schema', async () => {
    mocks.failure.mockImplementation(() => AppError.notFound('Game'))

    expect(await request('output')).toMatchObject({
      status: 404,
      error: { message: 'Game not found' },
    })
  })

  it('keeps input validation errors', async () => {
    expect(await request('input')).toMatchObject({
      status: 400,
      error: { data: { code: 'BAD_REQUEST', zodError: { formErrors: [expect.any(String)] } } },
    })
  })

  it('converts once when one procedure calls another', async () => {
    const inner = captureDomainError(() => AppError.notFound('Game'))
    mocks.failure.mockImplementation(() => AppError.internalError('Lookup failed', inner))

    expect(await request('nested')).toMatchObject({
      status: 500,
      error: { message: 'Lookup failed', data: { code: 'INTERNAL_SERVER_ERROR' } },
    })
  })
})

describe('errors outside a procedure body', () => {
  it('rejects a caller with a TRPCError when a permission is missing', async () => {
    const user = { id: 'user', email: null, name: null, role: 'USER' as const, showNsfw: false }
    const caller = webRouter.createCaller({
      prisma,
      headers: undefined,
      session: { user: { ...user, permissions: [] } },
    })

    const error: unknown = await caller.permitted().catch((failure: unknown) => failure)

    expect(error).toBeInstanceOf(TRPCError)
    expect(error).toMatchObject({ code: 'FORBIDDEN' })
  })

  it('answers a used up API key quota as a tRPC error', async () => {
    mocks.authorizeApiKey.mockResolvedValue({ id: 'key' })
    mocks.consumeRequest.mockResolvedValue({
      isAllowed: false,
      max: 1,
      windowMs: 1,
      retryAfterMs: 1,
    })

    expect(await requestMobile('fail', { 'x-api-key': 'ERK.prefix.key' })).toMatchObject({
      status: 429,
      error: { data: { code: 'TOO_MANY_REQUESTS' } },
    })
  })

  it('converts an error thrown while creating the mobile context', async () => {
    mocks.authorizeApiKey.mockResolvedValue(null)

    expect(
      await requestMobile('fail', { authorization: 'ApiKey ERK.prefix.unknown' }),
    ).toMatchObject({
      status: 401,
      error: { message: 'Invalid API key', data: { code: 'UNAUTHORIZED' } },
    })
  })

  it('converts an error thrown while creating the web context', async () => {
    mocks.auth.mockImplementation(async () => AppError.forbidden('No access'))

    expect(await requestWeb('fail')).toMatchObject({
      status: 403,
      error: { message: 'No access', data: { code: 'FORBIDDEN' } },
    })
  })
})

describe('toTRPCError', () => {
  it('keeps the message, stack and Error cause', () => {
    const cause = new Error('Connection lost')
    const error = captureDomainError(() => AppError.internalError('Operation failed', cause))

    expect(toTRPCError(error)).toMatchObject({
      name: 'TRPCError',
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Operation failed',
      stack: error.stack,
      cause,
    })
  })

  it.each(Object.values(ERROR_CODES))('uses the HTTP status tRPC has for %s', (kind: ErrorCode) => {
    const error = captureDomainError(() => AppError.custom(kind, 'Reason'))

    expect(getHTTPStatusCodeFromError(toTRPCError(error))).toBe(ERROR_HTTP_STATUS[kind])
  })
})
