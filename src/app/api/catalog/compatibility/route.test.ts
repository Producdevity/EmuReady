import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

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

describe('GET /api/catalog/compatibility', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.validateAndConsumeApiKey.mockResolvedValue(undefined)
    mocks.getDeviceCompatibility.mockResolvedValue({ systems: [] })
  })

  it('returns public results whoever owns the API key', async () => {
    const response = await GET(
      new NextRequest(`https://www.emuready.com/api/catalog/compatibility?deviceId=${deviceId}`, {
        headers: { 'x-api-key': 'ERK.prefix.secret' },
      }),
    )

    expect(response.status).toBe(200)
    expect(mocks.getDeviceCompatibility).toHaveBeenCalledWith(
      expect.objectContaining({ deviceId }),
      { prisma: mocks.prisma },
    )
  })
})
