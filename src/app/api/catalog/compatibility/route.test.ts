import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ClientUsageRecorder } from '@/features/api-access/client-usage/server/client-usage.recorder'
import { RequestRefusedError } from '@/features/api-access/request-limits/server/request-refused-error'
import { AppError } from '@/lib/errors'

const mocks = vi.hoisted(() => ({
  validateAndConsumeApiKey: vi.fn(),
  getDeviceCompatibility: vi.fn(),
  prisma: {},
}))

vi.mock('next/server', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('next/server')
  return { ...actual, connection: vi.fn() }
})

vi.mock('@/lib/api/validateApiKey', () => ({
  validateAndConsumeApiKey: mocks.validateAndConsumeApiKey,
}))

vi.mock('@/server/services/catalog.service', () => ({
  getDeviceCompatibility: mocks.getDeviceCompatibility,
}))

vi.mock('@/server/db', () => ({ prisma: mocks.prisma }))

const { GET } = await import('./route')

const deviceId = '7f1b6a52-2f1c-4c3e-9d55-1b0a3c9e4f21'
const systemIds = ['0a4c2a0e-6a53-4f0a-9f43-0f4b1c5f7a01', '0a4c2a0e-6a53-4f0a-9f43-0f4b1c5f7a02']

function get(query: Record<string, string>) {
  const url = new URL('https://www.emuready.com/api/catalog/compatibility')
  url.search = new URLSearchParams(query).toString()
  return GET(new NextRequest(url))
}

describe('GET /api/catalog/compatibility', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.validateAndConsumeApiKey.mockResolvedValue(null)
    mocks.getDeviceCompatibility.mockResolvedValue({ systems: [] })
  })

  it('counts the call', async () => {
    const record = vi.spyOn(ClientUsageRecorder.prototype, 'record').mockReturnValueOnce()
    await get({ deviceId })

    expect(record).toHaveBeenCalledExactlyOnceWith(expect.any(Headers), [
      '/api/catalog/compatibility',
    ])
  })

  it('reads the filters from the query string', async () => {
    await get({
      deviceId,
      systemIds: systemIds.join(','),
      includeEmulatorBreakdown: 'true',
      minListingCount: '3',
    })

    expect(mocks.getDeviceCompatibility).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        deviceId,
        systemIds,
        includeEmulatorBreakdown: true,
        minListingCount: 3,
      }),
      { prisma: mocks.prisma },
    )
  })

  it('keeps shared caches from answering, because every request uses API key quota', async () => {
    const response = await get({ deviceId })

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  })

  it('refuses a request without a valid API key before reading any data', async () => {
    mocks.validateAndConsumeApiKey.mockImplementation(async () =>
      AppError.unauthorized('API key required'),
    )

    const response = await get({ deviceId })

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'UNAUTHORIZED', message: 'API key required' },
    })
    expect(mocks.getDeviceCompatibility).not.toHaveBeenCalled()
  })

  it('says which quota is used up and when to come back', async () => {
    mocks.validateAndConsumeApiKey.mockRejectedValue(
      new RequestRefusedError({ isAllowed: false, max: 50, windowMs: 60_000, retryAfterMs: 9_001 }),
    )

    const response = await get({ deviceId })

    expect(response.status).toBe(429)
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'TOO_MANY_REQUESTS' } })
    expect(response.headers.get('X-RateLimit-Limit')).toBe('50')
    expect(response.headers.get('Retry-After')).toBe('10')
  })

  it('answers invalid query parameters with 400 and the reason', async () => {
    const response = await get({ deviceId: 'not-a-uuid' })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'BAD_REQUEST', details: [{ path: ['deviceId'] }] },
    })
    expect(mocks.getDeviceCompatibility).not.toHaveBeenCalled()
  })

  it('does not reveal an unexpected failure', async () => {
    mocks.getDeviceCompatibility.mockRejectedValue(new Error('connection to 10.0.0.1 refused'))

    const response = await get({ deviceId })

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' },
    })
  })
})
