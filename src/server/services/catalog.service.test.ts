import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Role } from '@orm/client'
import type * as VerifiedDevelopers from '@/server/repositories/verified-developers.repository'

const mockDeviceById = vi.hoisted(() => vi.fn())
const mockFindByModelAndBrandName = vi.hoisted(() => vi.fn())
const mockGetDeviceCompatibilityData = vi.hoisted(() => vi.fn())
const mockGetSocCompatibilityData = vi.hoisted(() => vi.fn())

const verifiedDeveloperRows = vi.hoisted(() => [
  { userId: 'soc-author', emulatorId: 'soc-emulator' },
])

const cacheMocks = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
}))

vi.mock('@/server/repositories/devices.repository', () => ({
  DevicesRepository: vi.fn().mockImplementation(function MockDevicesRepository() {
    return {
      byId: mockDeviceById,
      findByModelAndBrandName: mockFindByModelAndBrandName,
    }
  }),
}))

vi.mock('@/server/repositories/listings.repository', () => ({
  ListingsRepository: vi.fn().mockImplementation(function MockListingsRepository() {
    return {
      getDeviceCompatibilityData: mockGetDeviceCompatibilityData,
      getSocCompatibilityData: mockGetSocCompatibilityData,
    }
  }),
}))

vi.mock('@/server/repositories/verified-developers.repository', async (importOriginal) => {
  const actual = await importOriginal<typeof VerifiedDevelopers>()
  return {
    ...actual,
    VerifiedDeveloperRepository: vi.fn().mockImplementation(function MockVerifiedDevelopers() {
      return {
        verifiedPairs: (pairs: { userId: string; emulatorId: string }[]) =>
          Promise.resolve(
            new actual.VerifiedDeveloperPairs(
              verifiedDeveloperRows.filter((row) =>
                pairs.some(
                  (pair) => pair.userId === row.userId && pair.emulatorId === row.emulatorId,
                ),
              ),
            ),
          ),
      }
    }),
  }
})

vi.mock('@/server/utils/cache/instances', () => ({
  catalogCompatibilityCache: cacheMocks,
}))

const { getDeviceCompatibility } = await import('./catalog.service')

const device = {
  id: 'device-1',
  modelName: 'Pocket',
  socId: 'soc-1',
  brand: { name: 'Brand' },
  soc: { id: 'soc-1', name: 'SoC', manufacturer: 'Maker' },
}

const cachedResponse = {
  device: {
    id: 'device-1',
    modelName: 'Pocket',
    brandName: 'Brand',
    socId: 'soc-1',
    socName: 'SoC',
    socManufacturer: 'Maker',
  },
  systems: [],
  generatedAt: new Date('2026-01-01T00:00:00.000Z'),
  cacheExpiresIn: 900,
}

describe('catalog compatibility cache', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDeviceById.mockResolvedValue(device)
    cacheMocks.get.mockReturnValue(cachedResponse)
  })

  it('uses the public cache key for regular users', async () => {
    await getDeviceCompatibility(
      { deviceId: 'device-1', systemIds: ['system-b', 'system-a'] },
      { prisma, viewer: { id: 'user-1', role: Role.USER, permissions: [] } },
    )

    expect(cacheMocks.get).toHaveBeenCalledWith(
      'device:device-1:systems:system-a,system-b:breakdown:true:min:1:soc:soc-1:visibility:public',
    )
  })

  it('uses the reviewer cache key for moderators', async () => {
    await getDeviceCompatibility(
      { deviceId: 'device-1', includeEmulatorBreakdown: false, minListingCount: 3 },
      { prisma, viewer: { id: 'mod-1', role: Role.MODERATOR, permissions: [] } },
    )

    expect(cacheMocks.get).toHaveBeenCalledWith(
      'device:device-1:systems:all:breakdown:false:min:3:soc:soc-1:visibility:reviewer',
    )
  })
})

function scoringListing(id: string, authorId: string, emulatorId: string, deviceId: string) {
  return {
    id,
    authorId,
    emulatorId,
    deviceId,
    performanceId: 1,
    performance: { id: 1, rank: 1, label: 'Perfect', description: null },
    successRate: 1,
    voteCount: 1,
    upvoteCount: 1,
    downvoteCount: 0,
    author: { id: authorId, trustScore: 0 },
    emulator: { id: emulatorId, name: emulatorId, logo: null },
    game: { id: `game-${id}`, system: { id: 'system-1', name: 'System', key: 'system' } },
    developerVerifications: [],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  }
}

describe('catalog compatibility without a cached response', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDeviceById.mockResolvedValue(device)
    cacheMocks.get.mockReturnValue(undefined)
  })

  it('marks SoC reports by verified developers of emulators the device has no reports for', async () => {
    mockGetDeviceCompatibilityData.mockResolvedValue([
      scoringListing('device-report', 'device-author', 'device-emulator', 'device-1'),
    ])
    mockGetSocCompatibilityData.mockResolvedValue([
      scoringListing('soc-report', 'soc-author', 'soc-emulator', 'device-2'),
    ])

    const response = await getDeviceCompatibility(
      { deviceId: 'device-1' },
      { prisma, viewer: { id: 'user-1', role: Role.USER, permissions: [] } },
    )

    expect(response.systems).toHaveLength(1)
    expect(response.systems[0]?.dataSource).toBe('soc')
    expect(response.systems[0]?.metrics.authoredByDeveloperCount).toBe(1)
  })
})
