import { TRPCError } from '@trpc/server'
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET as mobileGET } from '@/app/api/mobile/trpc/[trpc]/route'
import { GET as webGET } from '@/app/api/trpc/[trpc]/route'
import { ClientUsageRecorder } from '@/features/api-access/client-usage/server/client-usage.recorder'
import type * as NextServer from 'next/server'

const mocks = vi.hoisted(() => ({
  error: new Error('Provider unavailable'),
  loggerError: vi.fn(),
  connection: vi.fn(async () => {}),
}))

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof NextServer>()),
  connection: mocks.connection,
}))
vi.mock('@/server/db', () => ({ prisma: {} }))
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.loggerError } }))
vi.mock('@/server/api/trpc', () => ({ createAppRouterTRPCContext: () => ({}) }))
vi.mock('@/server/api/mobileContext', () => ({ createMobileTRPCFetchContext: () => ({}) }))
vi.mock('@/server/api/root', async () => {
  const trpc = (await import('@trpc/server')).initTRPC.create()
  return {
    appRouter: trpc.router({
      probe: trpc.procedure.query(() => {
        throw mocks.error
      }),
      games: trpc.router({ get: trpc.procedure.query(() => []) }),
    }),
  }
})
vi.mock('@/server/api/routers/mobile', async () => {
  const trpc = (await import('@trpc/server')).initTRPC.create()
  return {
    mobileRouter: trpc.router({
      probe: trpc.procedure.query(() => {
        throw mocks.error
      }),
      games: trpc.router({ get: trpc.procedure.query(() => []) }),
    }),
  }
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.error = new Error('Provider unavailable')
})

describe.each([
  { name: 'web', get: webGET, endpoint: '/api/trpc' },
  { name: 'mobile', get: mobileGET, endpoint: '/api/mobile/trpc' },
])('$name tRPC route reporting', (route) => {
  it('reports handled 500 responses through the exported GET handler', async () => {
    const response = await route.get(new NextRequest(`https://example.test${route.endpoint}/probe`))

    expect(response.status).toBe(500)
    expect(mocks.connection).toHaveBeenCalledTimes(1)
    expect(mocks.loggerError).toHaveBeenCalledExactlyOnceWith('[tRPC] Server error', mocks.error, {
      procedure: 'probe',
      code: 'INTERNAL_SERVER_ERROR',
    })
  })

  it('excludes expected 401 responses from server-error reporting', async () => {
    mocks.error = new TRPCError({ code: 'UNAUTHORIZED' })

    const response = await route.get(new NextRequest(`https://example.test${route.endpoint}/probe`))

    expect(response.status).toBe(401)
    expect(mocks.loggerError).not.toHaveBeenCalled()
  })
})

describe.each([
  { name: 'web', get: webGET, endpoint: '/api/trpc' },
  { name: 'mobile', get: mobileGET, endpoint: '/api/mobile/trpc' },
])('$name tRPC route usage counts', (route) => {
  const record = vi.spyOn(ClientUsageRecorder.prototype, 'record').mockReturnValue()

  it('counts every known procedure of a batch under its full path', async () => {
    const headers = { 'user-agent': 'GameNative/1.4.2' }
    await route.get(
      new NextRequest(
        `https://example.test${route.endpoint}/games.get,no.such.procedure,games.get?batch=1&input=${encodeURIComponent('{}')}`,
        { headers },
      ),
    )

    expect(record).toHaveBeenCalledExactlyOnceWith(expect.any(Headers), [
      `${route.endpoint}/games.get`,
      `${route.endpoint}/games.get`,
    ])
    expect(record.mock.calls[0][0].get('user-agent')).toBe('GameNative/1.4.2')
  })
})
