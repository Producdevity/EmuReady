import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type AuthorizedKey } from '@/features/api-access/request-limits/server/api-key-cache'
import { ms } from '@/utils/time'
import type * as ApiAccess from '@/server/services/api-access.service'
import type * as NextServer from 'next/server'

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  verifyToken: vi.fn(),
  authorize: vi.fn(),
  consumeRequest: vi.fn(),
}))

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof NextServer>()),
  connection: vi.fn(),
}))
vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }))
vi.mock('@clerk/backend', () => ({ verifyToken: mocks.verifyToken }))
vi.mock('@/server/db', () => ({
  prisma: { user: { findUnique: async () => null } },
}))
vi.mock('@/features/api-access/client-usage/server/client-usage.recorder', () => ({
  ClientUsageRecorder: class {
    record() {}
  },
}))
vi.mock('@/server/services/api-access.service', async (importOriginal) => ({
  ...(await importOriginal<typeof ApiAccess>()),
  createApiAccessService: () => ({
    authorize: mocks.authorize,
    consumeRequest: mocks.consumeRequest,
  }),
}))
vi.mock('@/server/api/root', async () => {
  const { createTRPCRouter, publicProcedure } = await import('@/server/api/trpc')
  return {
    appRouter: createTRPCRouter({
      ping: publicProcedure.query(() => 'ok'),
      cpus: createTRPCRouter({ options: publicProcedure.query(() => 'ok') }),
    }),
  }
})
vi.mock('@/server/api/routers/mobile', async () => {
  const { createMobileTRPCRouter, mobilePublicProcedure } = await import('./mobileContext')
  return {
    mobileRouter: createMobileTRPCRouter({
      ping: mobilePublicProcedure.query(() => 'ok'),
      catalog: createMobileTRPCRouter({
        getDeviceCompatibility: mobilePublicProcedure.query(() => 'ok'),
      }),
    }),
  }
})
vi.mock('@/server/services/catalog.service', () => ({
  getDeviceCompatibility: async () => ({ systems: [] }),
}))

const IP = '203.0.113.7'
const ANONYMOUS_REQUESTS = 100
const SIGNED_IN_REQUESTS = 1_000
const WINDOW = ms.minutes(3)
const KEY = 'ERK.prefix.payload'
const DEVICE_ID = '7f1b6a52-2f1c-4c3e-9d55-1b0a3c9e4f21'
const apiKey: AuthorizedKey = {
  id: 'key',
  isSystemKey: false,
  burstQuota: 500,
  weeklyQuota: 0,
  monthlyQuota: 0,
  expiresAt: null,
}

let now = 0
let callWeb: (request: NextRequest) => Promise<Response>
let callMobile: (request: NextRequest) => Promise<Response>
let callCatalog: (request: NextRequest) => Promise<Response>

beforeEach(async () => {
  vi.resetModules()
  vi.clearAllMocks()
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production')
  vi.stubEnv('PLAYWRIGHT_TEST', '')
  vi.stubEnv('DISABLE_RATE_LIMIT', '')
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  now = 1_000
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  globalThis.sharedRequestLimits = undefined
  globalThis.sharedApiKeyCache = undefined
  mocks.auth.mockResolvedValue({ userId: null })
  mocks.verifyToken.mockRejectedValue(new Error('Invalid token'))
  mocks.authorize.mockResolvedValue(null)
  callWeb = (await import('@/app/api/trpc/[trpc]/route')).GET
  callMobile = (await import('@/app/api/mobile/trpc/[trpc]/route')).GET
  callCatalog = (await import('@/app/api/catalog/compatibility/route')).GET
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

function pass(time: number) {
  now += time
  vi.advanceTimersByTime(time)
}

function mobile(headers: Record<string, string> = {}, path = 'ping') {
  const url = `https://example.test/api/mobile/trpc/${path}`
  return callMobile(new NextRequest(url, { headers: { 'x-forwarded-for': IP, ...headers } }))
}

function catalog(headers: Record<string, string>) {
  const url = `https://example.test/api/catalog/compatibility?deviceId=${DEVICE_ID}`
  return callCatalog(new NextRequest(url, { headers: { 'x-forwarded-for': IP, ...headers } }))
}

function web(path = 'ping') {
  const url = `https://example.test/api/trpc/${path}`
  return callWeb(new NextRequest(url, { headers: { 'x-forwarded-for': IP } }))
}

async function repeat(times: number, send: (index: number) => Promise<Response>) {
  const statuses = new Set<number>()
  for (let index = 0; index < times; index++) statuses.add((await send(index)).status)
  return [...statuses]
}

const limitOf = (response: Response) => response.headers.get('X-RateLimit-Limit')

describe('without a key or a session', () => {
  it('allows 100 requests per address over both APIs and says when to come back', async () => {
    expect(await repeat(ANONYMOUS_REQUESTS / 2, () => web())).toEqual([200])
    pass(ms.minutes(1))
    expect(await repeat(ANONYMOUS_REQUESTS / 2, () => mobile())).toEqual([200])

    for (const refused of [await web(), await mobile()]) {
      expect(refused.status).toBe(429)
      expect(await refused.json()).toEqual({
        error: 'Rate limit exceeded. Please try again later.',
      })
      expect(limitOf(refused)).toBe('100')
      expect(refused.headers.get('X-RateLimit-Window')).toBe(String(WINDOW))
      expect(refused.headers.get('Retry-After')).toBe('120')
    }
    expect((await mobile({ 'x-forwarded-for': '203.0.113.8' })).status).toBe(200)

    pass(ms.minutes(2) + 1)
    expect((await mobile()).status).toBe(200)
  })

  it('keeps the limit of one client out of answers that a shared cache may keep', async () => {
    for (const shared of [
      await web('cpus.options'),
      await mobile({}, 'catalog.getDeviceCompatibility'),
    ]) {
      expect(shared.headers.get('Cache-Control')).toMatch(/^public/)
      expect(limitOf(shared)).toBeNull()
    }
    expect(limitOf(await web())).toBe('100')
  })

  it('logs a refused client once per window', async () => {
    await repeat(ANONYMOUS_REQUESTS + 5, () => mobile())
    expect(console.warn).toHaveBeenCalledOnce()

    pass(WINDOW + 1)
    await repeat(ANONYMOUS_REQUESTS + 5, () => mobile())
    expect(console.warn).toHaveBeenCalledTimes(2)
  })

  it('counts a batch as one request', async () => {
    expect(await repeat(ANONYMOUS_REQUESTS, () => mobile({}, 'ping,ping,ping?batch=1'))).toEqual([
      200,
    ])
    expect((await mobile()).status).toBe(429)
  })

  it('keeps the address limit for made-up session tokens and stops checking them', async () => {
    const forged = (index: number) => mobile({ authorization: `Bearer forged-${index}` })
    expect(await repeat(ANONYMOUS_REQUESTS, forged)).toEqual([200])
    expect(await repeat(5, forged)).toEqual([429])
    expect(mocks.verifyToken).toHaveBeenCalledTimes(ANONYMOUS_REQUESTS)
  })
})

describe('signed in', () => {
  it('counts per person over both APIs, whatever the address already used', async () => {
    await repeat(ANONYMOUS_REQUESTS + 1, () => mobile())
    mocks.verifyToken.mockResolvedValue({ sub: 'person' })
    mocks.auth.mockResolvedValue({ userId: 'person' })
    const signedIn = () => mobile({ authorization: 'Bearer token' })

    expect(limitOf(await signedIn())).toBe('1000')
    expect(await repeat(SIGNED_IN_REQUESTS - 2, signedIn)).toEqual([200])
    expect((await web()).status).toBe(200)

    const refused = await web()
    expect(refused.status).toBe(429)
    expect(limitOf(refused)).toBe('1000')
    mocks.auth.mockResolvedValue({ userId: 'someone else' })
    expect((await web()).status).toBe(200)
  })
})

describe('with an API key', () => {
  const withKey = (path?: string) => mobile({ 'x-api-key': KEY }, path)
  const randomKey = (index: number) => mobile({ 'x-api-key': `ERK.${index}.payload` })
  const allowed = { isAllowed: true, max: 500, windowMs: ms.minutes(1), retryAfterMs: 0 }

  beforeEach(() => {
    mocks.authorize.mockImplementation(async (raw: string) => (raw === KEY ? apiKey : null))
    mocks.consumeRequest.mockResolvedValue(allowed)
  })

  it('lets the quota of the key decide and counts a batch once', async () => {
    await repeat(ANONYMOUS_REQUESTS + 1, () => mobile())

    const response = await withKey('ping,ping?batch=1')
    expect(response.status).toBe(200)
    expect(limitOf(response)).toBe('500')
    expect(response.headers.get('X-RateLimit-Window')).toBe('60000')
    expect(mocks.consumeRequest).toHaveBeenCalledOnce()

    mocks.consumeRequest.mockResolvedValue({ ...allowed, isAllowed: false, retryAfterMs: 1_500 })
    const refused = await withKey()
    expect(refused.status).toBe(429)
    expect(limitOf(refused)).toBe('500')
    expect(refused.headers.get('Retry-After')).toBe('2')
  })

  it.each([
    ['a system key', { ...apiKey, isSystemKey: true }],
    ['a key without any quota', { ...apiKey, burstQuota: 0 }],
  ])('keeps the address limit for %s', async (_name, key) => {
    mocks.authorize.mockResolvedValue(key)
    mocks.consumeRequest.mockResolvedValue(null)

    expect(await repeat(ANONYMOUS_REQUESTS / 2, () => withKey())).toEqual([200])
    expect(await repeat(ANONYMOUS_REQUESTS / 2, () => catalog({ 'x-api-key': KEY }))).toEqual([200])
    for (const refused of [await withKey(), await catalog({ 'x-api-key': KEY })]) {
      expect(refused.status).toBe(429)
      expect(limitOf(refused)).toBe('100')
      expect(refused.headers.get('Cache-Control')).toBe('private, no-store')
    }
  })

  it('looks a key up once a minute, also an unknown one, and refuses it once expired', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: 0 })
    const expiring = { ...apiKey, expiresAt: new Date(ms.seconds(30)) }
    mocks.authorize.mockImplementation(async (raw: string) => (raw === KEY ? expiring : null))
    await repeat(3, () => withKey())
    await repeat(3, () => randomKey(1))
    expect(mocks.authorize).toHaveBeenCalledTimes(2)

    pass(ms.seconds(31))
    expect(limitOf(await withKey())).toBe('100')
    pass(ms.seconds(30))
    await withKey()
    expect(mocks.authorize).toHaveBeenCalledTimes(3)
  })

  it('stops looking up random keys, while a known key keeps working', async () => {
    await withKey()
    expect(await repeat(ANONYMOUS_REQUESTS, randomKey)).toEqual([200])
    expect((await randomKey(ANONYMOUS_REQUESTS)).status).toBe(429)
    expect(mocks.authorize).toHaveBeenCalledTimes(ANONYMOUS_REQUESTS + 1)
    expect((await withKey()).status).toBe(200)
  })

  it('does not blame the client or remember the key when the lookup fails', async () => {
    mocks.authorize.mockRejectedValue(new Error('Database down'))
    expect(await repeat(ANONYMOUS_REQUESTS + 1, () => withKey())).toEqual([500])

    mocks.authorize.mockResolvedValue(apiKey)
    expect((await withKey()).status).toBe(200)
  })
})
