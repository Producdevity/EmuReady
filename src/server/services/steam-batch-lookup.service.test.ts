import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createUnusedPrismaClient } from '@/test/unused-prisma'
import { ApprovalStatus } from '@orm'

const validateSteamAppIdsMock = vi.hoisted(() => vi.fn())
const matchSteamAppIdsToNamesMock = vi.hoisted(() => vi.fn())
const batchBySteamAppIdsMock = vi.hoisted(() => vi.fn())
const hiddenUserIdsMock = vi.hoisted(() => vi.fn())

const steamBatchQueryCacheMock = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
}))

const gamesRepositoryMock = vi.hoisted(() =>
  vi.fn().mockImplementation(function MockGamesRepository() {
    return {
      batchBySteamAppIds: batchBySteamAppIdsMock,
    }
  }),
)

vi.mock('@/features/user-blocks/server/user-block.service', () => ({
  createUserBlockService: () => ({ hiddenUserIds: hiddenUserIdsMock }),
}))

vi.mock('@/server/utils/cache', () => ({
  steamBatchQueryCache: steamBatchQueryCacheMock,
}))

vi.mock('@/server/utils/steamGameBatcher', () => ({
  validateSteamAppIds: validateSteamAppIdsMock,
  matchSteamAppIdsToNames: matchSteamAppIdsToNamesMock,
}))

vi.mock('@/server/repositories/games.repository', () => ({
  GamesRepository: gamesRepositoryMock,
}))

const { lookupGamesBySteamAppIds } = await import('./steam-batch-lookup.service')

const prisma = createUnusedPrismaClient()

const gameWithListing = {
  id: 'game-1',
  title: 'Half-Life 2',
  normalizedTitle: 'half life 2',
  systemId: 'system-1',
  imageUrl: null,
  boxartUrl: null,
  bannerUrl: null,
  tgdbGameId: null,
  metadata: { steamAppId: '220' },
  isErotic: false,
  ageRating: null,
  status: ApprovalStatus.APPROVED,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  system: {
    id: 'system-1',
    name: 'PC',
    key: 'pc',
  },
  _count: {
    listings: 1,
  },
  listings: [
    {
      id: 'listing-1',
      deviceId: 'device-1',
      gameId: 'game-1',
      emulatorId: 'emulator-1',
      performanceId: 1,
      notes: 'Runs well',
      upvoteCount: 4,
      downvoteCount: 1,
      voteCount: 5,
      successRate: 0.8,
      device: {
        id: 'device-1',
        modelName: 'Pocket',
        soc: null,
      },
      emulator: {
        id: 'emulator-1',
        name: 'GameHub',
        logo: null,
      },
      performance: {
        id: 1,
        label: 'Perfect',
        rank: 1,
        description: null,
      },
      customFieldValues: [],
    },
  ],
}

describe('lookupGamesBySteamAppIds', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    validateSteamAppIdsMock.mockReturnValue({ valid: true, errors: [] })
    steamBatchQueryCacheMock.get.mockReturnValue(undefined)
    hiddenUserIdsMock.mockResolvedValue([])
  })

  it('rejects invalid Steam App IDs before cache, Steam metadata, or repository work', async () => {
    validateSteamAppIdsMock.mockReturnValue({
      valid: false,
      errors: ['Invalid Steam App ID format: abc'],
    })

    await expect(
      lookupGamesBySteamAppIds(
        {
          steamAppIds: ['abc'],
          maxListingsPerGame: 1,
        },
        { prisma },
      ),
    ).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      message: 'Invalid Steam App ID format: abc',
    })

    expect(steamBatchQueryCacheMock.get).not.toHaveBeenCalled()
    expect(matchSteamAppIdsToNamesMock).not.toHaveBeenCalled()
    expect(gamesRepositoryMock).not.toHaveBeenCalled()
  })

  it('preserves unresolved Steam App IDs as not found results', async () => {
    matchSteamAppIdsToNamesMock.mockResolvedValue([
      { steamAppId: '999', gameName: null, matchStrategy: 'not_found' },
      { steamAppId: '220', gameName: 'Half-Life 2', matchStrategy: 'exact' },
    ])
    batchBySteamAppIdsMock.mockResolvedValue([
      {
        steamAppId: '220',
        game: gameWithListing,
        matchStrategy: 'exact',
      },
    ])

    const response = await lookupGamesBySteamAppIds(
      {
        steamAppIds: ['999', '220'],
        emulatorName: 'GameHub',
        maxListingsPerGame: 1,
        minimal: true,
      },
      { prisma, showNsfw: false },
    )

    expect(response).toMatchObject({
      success: true,
      totalRequested: 2,
      totalFound: 1,
      totalNotFound: 1,
    })
    expect(response.results).toEqual([
      {
        game_id: null,
        steam_app_id: '999',
        title: null,
        performance: null,
        emulator: null,
        device: null,
        listing: null,
      },
      {
        game_id: 'game-1',
        steam_app_id: '220',
        title: 'Half-Life 2',
        performance: gameWithListing.listings[0].performance,
        emulator: gameWithListing.listings[0].emulator,
        device: gameWithListing.listings[0].device,
        listing: {
          id: 'listing-1',
          notes: 'Runs well',
          upvoteCount: 4,
          downvoteCount: 1,
          voteCount: 5,
          successRate: 0.8,
        },
      },
    ])

    const repositoryInput = batchBySteamAppIdsMock.mock.calls[0]?.[0]
    expect(repositoryInput).toBeInstanceOf(Map)
    if (!(repositoryInput instanceof Map)) throw new Error('Expected repository input to be a Map')

    expect(Array.from(repositoryInput.entries())).toEqual([['220', 'Half-Life 2']])
    expect(batchBySteamAppIdsMock).toHaveBeenCalledWith(repositoryInput, {
      emulatorName: 'GameHub',
      maxListingsPerGame: 1,
      showNsfw: false,
      hiddenUserIds: [],
    })
    expect(steamBatchQueryCacheMock.set).toHaveBeenCalledWith(
      'batch:999,220:GameHub:1:false:true:none',
      response,
    )
  })

  describe('with a viewer who has blocks', () => {
    const input = { steamAppIds: ['220'], maxListingsPerGame: 1 }

    beforeEach(() => {
      matchSteamAppIdsToNamesMock.mockResolvedValue([
        { steamAppId: '220', gameName: 'Half-Life 2', matchStrategy: 'exact' },
      ])
      batchBySteamAppIdsMock.mockResolvedValue([])
    })

    it('resolves hidden users for the viewer and passes them to the repository', async () => {
      hiddenUserIdsMock.mockResolvedValue(['user-b', 'user-a'])

      await lookupGamesBySteamAppIds(input, { prisma, viewerId: 'viewer-1' })

      expect(hiddenUserIdsMock).toHaveBeenCalledWith('viewer-1')
      expect(batchBySteamAppIdsMock).toHaveBeenCalledWith(
        expect.any(Map),
        expect.objectContaining({ hiddenUserIds: ['user-b', 'user-a'] }),
      )
    })

    it('keys the cache by the sorted hidden user IDs', async () => {
      hiddenUserIdsMock.mockResolvedValue(['user-b', 'user-a'])

      await lookupGamesBySteamAppIds(input, { prisma, viewerId: 'viewer-1' })

      expect(steamBatchQueryCacheMock.get).toHaveBeenCalledWith(
        'batch:220:all:1:false:false:user-a,user-b',
      )
      expect(steamBatchQueryCacheMock.set).toHaveBeenCalledWith(
        'batch:220:all:1:false:false:user-a,user-b',
        expect.anything(),
      )
    })

    it('uses different cache keys for viewers with different blocks', async () => {
      hiddenUserIdsMock.mockResolvedValueOnce(['user-a'])
      await lookupGamesBySteamAppIds(input, { prisma, viewerId: 'viewer-1' })
      hiddenUserIdsMock.mockResolvedValueOnce(['user-c'])
      await lookupGamesBySteamAppIds(input, { prisma, viewerId: 'viewer-2' })
      hiddenUserIdsMock.mockResolvedValueOnce([])
      await lookupGamesBySteamAppIds(input, { prisma })

      const keys = steamBatchQueryCacheMock.get.mock.calls.map((call) => call[0])
      expect(new Set(keys).size).toBe(3)
    })

    it('shares one cache key between viewers hiding the same users', async () => {
      hiddenUserIdsMock.mockResolvedValueOnce(['user-a', 'user-b'])
      await lookupGamesBySteamAppIds(input, { prisma, viewerId: 'viewer-1' })
      hiddenUserIdsMock.mockResolvedValueOnce(['user-b', 'user-a'])
      await lookupGamesBySteamAppIds(input, { prisma, viewerId: 'viewer-2' })

      const keys = steamBatchQueryCacheMock.get.mock.calls.map((call) => call[0])
      expect(keys[0]).toBe(keys[1])
    })
  })
})
