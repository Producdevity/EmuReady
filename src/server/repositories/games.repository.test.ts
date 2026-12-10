import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApprovalStatus, type PrismaClient } from '@orm/client'
import { GamesRepository } from './games.repository'

vi.mock('@orm/client', async () => {
  const actual = await import('@orm/client')
  return {
    ...actual,
    Prisma: {
      QueryMode: {
        insensitive: 'insensitive',
      },
      SortOrder: {
        asc: 'asc',
        desc: 'desc',
      },
    },
  }
})

describe('GamesRepository - batchBySteamAppIds', () => {
  let prisma: PrismaClient
  let repository: GamesRepository

  beforeEach(() => {
    prisma = {
      game: {
        findMany: vi.fn(),
      },
    } as unknown as PrismaClient
    repository = new GamesRepository(prisma)
  })

  const mockGame1 = {
    id: 'game-1',
    title: 'Half-Life 2',
    normalizedTitle: 'half-life 2',
    systemId: 'pc',
    imageUrl: 'https://example.com/hl2.jpg',
    boxartUrl: null,
    bannerUrl: null,
    tgdbGameId: null,
    metadata: { steamAppId: '220' },
    isErotic: false,
    ageRating: null,
    status: ApprovalStatus.APPROVED,
    submittedBy: null,
    submittedAt: null,
    approvedBy: null,
    approvedAt: null,
    createdAt: new Date(),
    system: { id: 'pc', name: 'PC', key: 'pc' },
    _count: { listings: 5 },
    listings: [],
  }

  const mockGame2 = {
    id: 'game-2',
    title: 'Counter-Strike 2',
    normalizedTitle: 'counter-strike 2',
    systemId: 'pc',
    imageUrl: 'https://example.com/cs2.jpg',
    boxartUrl: null,
    bannerUrl: null,
    tgdbGameId: null,
    metadata: null,
    isErotic: false,
    ageRating: null,
    status: ApprovalStatus.APPROVED,
    submittedBy: null,
    submittedAt: null,
    approvedBy: null,
    approvedAt: null,
    createdAt: new Date(),
    system: { id: 'pc', name: 'PC', key: 'pc' },
    _count: { listings: 3 },
    listings: [],
  }

  it('should match games by Steam App ID in metadata', async () => {
    const steamAppIdToName = new Map([
      ['220', 'Half-Life 2'],
      ['730', 'Counter-Strike 2'],
    ])

    vi.mocked(prisma.game.findMany).mockResolvedValueOnce([mockGame1, mockGame2])

    const results = await repository.batchBySteamAppIds(steamAppIdToName)

    expect(results).toHaveLength(2)
    expect(results[0]).toMatchObject({
      steamAppId: '220',
      matchStrategy: 'metadata',
    })
    expect(results[0]?.game?.id).toBe('game-1')
  })

  it('should match games by exact title when no metadata', async () => {
    const steamAppIdToName = new Map([['730', 'Counter-Strike 2']])

    vi.mocked(prisma.game.findMany).mockResolvedValueOnce([mockGame2])

    const results = await repository.batchBySteamAppIds(steamAppIdToName)

    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      steamAppId: '730',
      matchStrategy: 'exact',
    })
    expect(results[0]?.game?.id).toBe('game-2')
  })

  it('should match games by normalized title', async () => {
    const steamAppIdToName = new Map([['730', 'Counter-Strike® 2']])

    vi.mocked(prisma.game.findMany).mockResolvedValueOnce([mockGame2])

    const results = await repository.batchBySteamAppIds(steamAppIdToName)

    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      steamAppId: '730',
      matchStrategy: 'normalized',
    })
  })

  it('should return not_found for missing games', async () => {
    const steamAppIdToName = new Map([['999999', 'Nonexistent Game']])

    vi.mocked(prisma.game.findMany).mockResolvedValueOnce([])

    const results = await repository.batchBySteamAppIds(steamAppIdToName)

    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      steamAppId: '999999',
      game: null,
      matchStrategy: 'not_found',
    })
  })

  it('should filter listings by emulator name', async () => {
    const steamAppIdToName = new Map([['220', 'Half-Life 2']])

    vi.mocked(prisma.game.findMany).mockResolvedValueOnce([mockGame1])

    await repository.batchBySteamAppIds(steamAppIdToName, {
      emulatorName: 'GameHub',
    })

    expect(vi.mocked(prisma.game.findMany)).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          listings: expect.objectContaining({
            where: expect.objectContaining({
              emulator: {
                name: {
                  equals: 'GameHub',
                  mode: 'insensitive',
                },
              },
            }),
          }),
        }),
      }),
    )
  })

  it('should respect maxListingsPerGame option', async () => {
    const steamAppIdToName = new Map([['220', 'Half-Life 2']])

    vi.mocked(prisma.game.findMany).mockResolvedValueOnce([mockGame1])

    await repository.batchBySteamAppIds(steamAppIdToName, {
      maxListingsPerGame: 5,
    })

    expect(vi.mocked(prisma.game.findMany)).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          listings: expect.objectContaining({
            take: 5,
          }),
        }),
      }),
    )
  })

  it('should filter out NSFW games when showNsfw is false', async () => {
    const steamAppIdToName = new Map([['220', 'Half-Life 2']])

    vi.mocked(prisma.game.findMany).mockResolvedValueOnce([mockGame1])

    await repository.batchBySteamAppIds(steamAppIdToName, {
      showNsfw: false,
    })

    expect(vi.mocked(prisma.game.findMany)).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isErotic: false,
        }),
      }),
    )
  })

  it('should exclude listings by hidden users', async () => {
    const steamAppIdToName = new Map([['220', 'Half-Life 2']])

    vi.mocked(prisma.game.findMany).mockResolvedValueOnce([mockGame1])

    await repository.batchBySteamAppIds(steamAppIdToName, {
      hiddenUserIds: ['hidden-1', 'hidden-2'],
    })

    expect(vi.mocked(prisma.game.findMany)).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          listings: expect.objectContaining({
            where: {
              status: ApprovalStatus.APPROVED,
              AND: [{ NOT: { author: { id: { in: ['hidden-1', 'hidden-2'] } } } }],
            },
          }),
        }),
      }),
    )
  })

  it('should not add an author filter when no users are hidden', async () => {
    const steamAppIdToName = new Map([['220', 'Half-Life 2']])

    vi.mocked(prisma.game.findMany).mockResolvedValueOnce([mockGame1])

    await repository.batchBySteamAppIds(steamAppIdToName, { hiddenUserIds: [] })

    expect(vi.mocked(prisma.game.findMany)).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          listings: expect.objectContaining({
            where: { status: ApprovalStatus.APPROVED },
          }),
        }),
      }),
    )
  })

  it('should handle large batches efficiently', async () => {
    const largeBatch = new Map<string, string>()
    const mockGames = []

    for (let i = 0; i < 100; i++) {
      largeBatch.set(String(i), `Game ${i}`)
      mockGames.push({
        ...mockGame1,
        id: `game-${i}`,
        title: `Game ${i}`,
        metadata: { steamAppId: String(i) },
      })
    }

    vi.mocked(prisma.game.findMany).mockResolvedValueOnce(mockGames)

    const results = await repository.batchBySteamAppIds(largeBatch)

    expect(results).toHaveLength(100)
    expect(vi.mocked(prisma.game.findMany)).toHaveBeenCalledTimes(1)
  })

  it('should prioritize metadata match over exact title match', async () => {
    const gameWithBothMatches = {
      ...mockGame1,
      title: 'Half-Life 2',
      metadata: { steamAppId: '220' },
    }

    const steamAppIdToName = new Map([['220', 'Half-Life 2']])

    vi.mocked(prisma.game.findMany).mockResolvedValueOnce([gameWithBothMatches])

    const results = await repository.batchBySteamAppIds(steamAppIdToName)

    expect(results[0]?.matchStrategy).toBe('metadata')
  })

  it('should handle empty input gracefully', async () => {
    const emptyMap = new Map<string, string>()

    vi.mocked(prisma.game.findMany).mockResolvedValueOnce([])

    const results = await repository.batchBySteamAppIds(emptyMap)

    expect(results).toHaveLength(0)
  })
})

describe('GamesRepository - byId viewer filtering', () => {
  const VIEWER_ID = 'viewer-1'
  const HIDDEN_ID = 'hidden-1'

  const findUnique = vi.fn()
  const findBlocks = vi.fn()
  let repository: GamesRepository

  beforeEach(() => {
    vi.clearAllMocks()
    findUnique.mockResolvedValue(null)
    findBlocks.mockResolvedValue([])
    const prisma = {
      game: { findUnique },
      userBlock: { findMany: findBlocks },
    } as unknown as PrismaClient
    repository = new GamesRepository(prisma)
  })

  it('excludes reports by users hidden from the viewer', async () => {
    findBlocks.mockResolvedValueOnce([{ blockerId: VIEWER_ID, blockedId: HIDDEN_ID }])

    await repository.byId('game-1', true, VIEWER_ID)

    const hiddenAuthors = { NOT: { author: { id: { in: [HIDDEN_ID] } } } }
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          listings: expect.objectContaining({
            where: { status: ApprovalStatus.APPROVED, AND: [hiddenAuthors] },
          }),
          pcListings: expect.objectContaining({
            where: { status: ApprovalStatus.APPROVED, AND: [hiddenAuthors] },
          }),
        }),
      }),
    )
  })

  it('combines the hidden-author filter with the banned-author filter', async () => {
    findBlocks.mockResolvedValueOnce([{ blockerId: VIEWER_ID, blockedId: HIDDEN_ID }])

    await repository.byId('game-1', false, VIEWER_ID)

    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          listings: expect.objectContaining({
            where: expect.objectContaining({
              AND: [
                {
                  OR: [
                    { authorId: null, status: ApprovalStatus.APPROVED },
                    { author: { userBans: expect.objectContaining({ none: expect.anything() }) } },
                  ],
                },
                { NOT: { author: { id: { in: [HIDDEN_ID] } } } },
              ],
            }),
          }),
        }),
      }),
    )
  })

  it('does not query blocks or filter authors without a viewer', async () => {
    await repository.byId('game-1', true)

    expect(findBlocks).not.toHaveBeenCalled()
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          listings: expect.objectContaining({ where: { status: ApprovalStatus.APPROVED } }),
          pcListings: expect.objectContaining({ where: { status: ApprovalStatus.APPROVED } }),
        }),
      }),
    )
  })
})

describe('GamesRepository - list', () => {
  it('orders equal titles by id, so pages never repeat or skip a game', async () => {
    const findMany = vi.fn().mockResolvedValue([])
    const prisma = {
      game: { findMany, count: vi.fn().mockResolvedValue(0) },
    } as unknown as PrismaClient

    await new GamesRepository(prisma).list({ sortField: 'title', sortDirection: 'asc' })

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: [{ title: 'asc' }, { id: 'asc' }] }),
    )
  })
})
