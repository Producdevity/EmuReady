import { TRPCError } from '@trpc/server'
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET as mobileGET, POST as mobilePOST } from '@/app/api/mobile/trpc/[trpc]/route'
import { GET as webGET, POST as webPOST } from '@/app/api/trpc/[trpc]/route'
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
vi.mock('@clerk/nextjs/server', () => ({ auth: async () => ({ userId: null }) }))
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
      echo: trpc.procedure.input((value) => value).mutation((options) => options.input),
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
      echo: trpc.procedure.input((value) => value).mutation((options) => options.input),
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

describe.each([
  { name: 'web', get: webGET, post: webPOST, endpoint: '/api/trpc' },
  { name: 'mobile', get: mobileGET, post: mobilePOST, endpoint: '/api/mobile/trpc' },
])('$name tRPC route requests', (route) => {
  const url = (path: string) => `https://example.test${route.endpoint}/${path}`

  it.each(['games.get,games.get', 'games.get%2Cgames.get'])(
    'answers the batch %s',
    async (path) => {
      const response = await route.get(new NextRequest(url(`${path}?batch=1`)))

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual([{ result: { data: [] } }, { result: { data: [] } }])
    },
  )

  it('refuses a path it cannot decode', async () => {
    const response = await route.get(new NextRequest(url('games%E0%A4%A')))

    expect(response.status).toBe(400)
  })

  it('hands the body to a mutation', async () => {
    const response = await route.post(
      new NextRequest(url('echo'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: 'Pokémon' }),
      }),
    )

    expect(await response.json()).toEqual({ result: { data: { title: 'Pokémon' } } })
  })
})
