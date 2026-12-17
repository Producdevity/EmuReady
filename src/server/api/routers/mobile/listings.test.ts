import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma as database } from '@/server/db'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { Role } from '@orm/client'

vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')

// Stub the api-keys schema so it doesn't pull unmocked enums from @orm
vi.mock('@/schemas/apiAccess', () => ({
  GetApiKeyUsageSchema: {},
  CreateApiKeySchema: {},
  UpdateApiKeySchema: {},
  RevokeApiKeySchema: {},
  ListApiKeysSchema: {},
}))

vi.mock('@/server/repositories/api-keys.repository', () => ({
  ApiKeysRepository: vi.fn().mockImplementation(function MockApiKeysRepository() {
    return {}
  }),
}))

const models = vi.hoisted(() => ({
  listing: { findFirst: vi.fn(), findMany: vi.fn() },
  userBlock: { findMany: vi.fn(), findFirst: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: models }))

const { mobileListingsRouter } = await import('./listings')

const USER_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const LISTING_ID = '00000000-0000-4000-a000-000000000010'
const EMULATOR_ID = '00000000-0000-4000-a000-000000000020'
function createCaller(viewerId: string | null = USER_ID) {
  return {
    caller: mobileListingsRouter.createCaller({
      session: viewerId
        ? {
            user: {
              id: viewerId,
              email: 'test@test.com',
              name: 'Test User',
              role: Role.USER,
              permissions: [],
              showNsfw: false,
            },
          }
        : null,
      prisma: database,
      headers: new Headers(),
      apiKey: null,
      viewerId,
    }),
    prisma: models,
  }
}

describe('mobile handheld report router', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    models.userBlock.findMany.mockReset().mockResolvedValue([])
    models.userBlock.findFirst.mockReset().mockResolvedValue(null)
  })

  describe('getEmulatorConfig block visibility', () => {
    const listing = {
      id: LISTING_ID,
      authorId: AUTHOR_ID,
      emulator: { name: 'Unsupported Emulator' },
      emulatorId: EMULATOR_ID,
      game: { title: 'Game', system: { name: 'System' } },
      customFieldValues: [],
    }

    beforeEach(() => {
      models.listing.findFirst.mockReset().mockResolvedValue(listing)
      models.userBlock.findMany.mockResolvedValue([{ blockerId: USER_ID, blockedId: AUTHOR_ID }])
    })

    it("refuses a block partner's report config for a signed-in viewer", async () => {
      const { caller } = createCaller()

      await expect(caller.getEmulatorConfig({ listingId: LISTING_ID })).rejects.toThrow(
        'You blocked the author of this Compatibility Report',
      )
    })

    it('applies no blocks when no user is signed in', async () => {
      const { caller, prisma } = createCaller(null)

      await expect(caller.getEmulatorConfig({ listingId: LISTING_ID })).rejects.toThrow(
        'Unsupported emulator type',
      )
      expect(prisma.userBlock.findMany).not.toHaveBeenCalled()
    })
  })

  describe('getEmulatorConfig Eden driver path', () => {
    const driver = '[Mr. Purple Turnip] turnip_mrpurple_T30|||turnip_mrpurple_T30.adpkg.zip'

    beforeEach(() => {
      models.userBlock.findMany.mockResolvedValue([])
      models.listing.findFirst.mockReset().mockResolvedValue({
        id: LISTING_ID,
        authorId: AUTHOR_ID,
        emulatorId: EMULATOR_ID,
        emulator: { name: 'Eden' },
        game: { title: 'Game', system: { name: 'System' } },
        customFieldValues: [
          {
            customFieldDefinition: { name: 'dynamic_driver_version' },
            value: driver,
          },
        ],
      })
    })

    it.each([
      { packageName: undefined, folder: 'dev.eden.eden_emulator' },
      { packageName: 'dev.legacy.eden_emulator' as const, folder: 'dev.legacy.eden_emulator' },
    ])('uses the $folder folder when the app sends $packageName', async (example) => {
      const { caller } = createCaller()

      const config = await caller.getEmulatorConfig({
        listingId: LISTING_ID,
        packageName: example.packageName,
      })

      expect(config.content).toContain(
        `driver_path=/storage/emulated/0/Android/data/${example.folder}/files/gpu_drivers/turnip_mrpurple_T30.adpkg.zip`,
      )
    })
  })

  it('asks for a sign-in before listing a profile', async () => {
    const { caller } = createCaller(null)

    await expect(caller.byUser({ userId: AUTHOR_ID })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    })
    expect(models.listing.findMany).not.toHaveBeenCalled()
  })
})

describe('reports by game', () => {
  const GAME_ID = '00000000-0000-4000-a000-000000000030'
  const OLDER_LISTING_ID = '00000000-0000-4000-a000-000000000009'
  const record = {
    id: LISTING_ID,
    deviceId: '00000000-0000-4000-a000-000000000040',
    emulatorId: '00000000-0000-4000-a000-000000000050',
    notes: 'Runs at full speed',
    createdAt: new Date('2026-11-01T12:00:00.000Z'),
    upvoteCount: 4,
    downvoteCount: 1,
    device: { modelName: 'Odin 2', brand: { name: 'AYN' } },
    emulator: { name: 'Eden' },
    performance: { label: 'Perfect', rank: 1 },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    models.userBlock.findMany.mockReset().mockResolvedValue([])
    models.listing.findMany
      .mockReset()
      .mockResolvedValue([record, { ...record, id: OLDER_LISTING_ID }])
  })

  describe('byGamePaged', () => {
    it('returns one slim page and a cursor when more reports follow', async () => {
      const { caller } = createCaller()

      const page = await caller.byGamePaged({ gameId: GAME_ID, limit: 1 })

      expect(page).toEqual({
        items: [
          {
            id: LISTING_ID,
            deviceId: record.deviceId,
            emulatorId: record.emulatorId,
            notes: record.notes,
            createdAt: record.createdAt,
            upVotes: 4,
            downVotes: 1,
            successRate: calculateWilsonScore(4, 1),
            device: record.device,
            emulator: record.emulator,
            performance: record.performance,
          },
        ],
        nextCursor: `2026-11-01T12:00:00.000Z_${LISTING_ID}`,
      })
      expect(models.listing.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 2 }))
    })

    it('reads the next page from the cursor', async () => {
      const { caller } = createCaller(null)
      models.listing.findMany.mockResolvedValue([])

      const page = await caller.byGamePaged({
        gameId: GAME_ID,
        cursor: `2026-11-01T12:00:00.000Z_${LISTING_ID}`,
      })

      expect(page).toEqual({ items: [], nextCursor: null })
      expect(models.listing.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 21 }))
      expect(models.userBlock.findMany).not.toHaveBeenCalled()
    })

    it.each([{ limit: 51 }, { limit: 0 }, { cursor: 'not-a-cursor' }])(
      'rejects %j before querying',
      async (input) => {
        const { caller } = createCaller()

        await expect(caller.byGamePaged({ gameId: GAME_ID, ...input })).rejects.toMatchObject({
          code: 'BAD_REQUEST',
        })
        expect(models.listing.findMany).not.toHaveBeenCalled()
      },
    )
  })
})
