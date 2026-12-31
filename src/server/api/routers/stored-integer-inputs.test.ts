import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type z } from 'zod'
import { PAGINATION } from '@/data/constants'
import { BookmarkFiltersSchema } from '@/features/bookmarks/shared/bookmark-filters.schemas'
import { GetMobileHandheldReportsSchema } from '@/features/reports/list/shared/mobile-report-query.schemas'
import { CreateCustomFieldCategorySchema } from '@/schemas/customFieldCategory'
import { CreateGameSchema } from '@/schemas/game'
import { type AdminCreateReleaseSchema, AdminPublishLatestSchema } from '@/schemas/releasesAdmin'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'
import { adminReleasesRouter } from './admin/releases'
import { customFieldCategoryRouter } from './customFieldCategories'
import { gamesRouter } from './games'
import { mobileListingsRouter } from './mobile/listings'
import { performanceScalesRouter } from './performanceScales'

const database = vi.hoisted(() => ({
  performanceScale: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
  customFieldCategory: {
    findUnique: vi.fn(),
    aggregate: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  game: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  release: { findFirst: vi.fn(), create: vi.fn() },
  listing: { findMany: vi.fn(), count: vi.fn() },
  vote: { findMany: vi.fn() },
  verifiedDeveloper: { findUnique: vi.fn() },
  user: { findUnique: vi.fn() },
  userBlock: { findMany: vi.fn(), findFirst: vi.fn() },
}))
const transaction = vi.hoisted(() => vi.fn())
vi.mock('@/server/db', () => ({ prisma: { ...database, $transaction: transaction } }))
vi.mock('@/server/utils/spam-check', () => ({
  SpamCheckService: class {
    check = vi.fn()
  },
}))

const id = '00000000-0000-4000-8000-000000000001'
const context = {
  prisma,
  headers: new Headers(),
  session: {
    user: {
      id,
      role: Role.SUPER_ADMIN,
      permissions: Object.values(PERMISSIONS),
      name: null,
      email: null,
      showNsfw: false,
    },
  },
}
const performance = performanceScalesRouter.createCaller(context)
const categories = customFieldCategoryRouter.createCaller(context)
const games = gamesRouter.createCaller(context)
const releases = adminReleasesRouter.createCaller(context)
const mobile = mobileListingsRouter.createCaller({ ...context, apiKey: null, viewerId: id })
const gameInput = { title: 'Test game', systemId: id }
const releaseInput = {
  channel: 'beta',
  versionName: '1.0',
  fileKey: 'android/beta/test.apk',
  fileSha256: 'a'.repeat(64),
  sizeBytes: 1,
} satisfies Omit<z.input<typeof AdminCreateReleaseSchema>, 'versionCode'>

beforeEach(() => {
  vi.clearAllMocks()
  transaction.mockImplementation(async (run: (tx: typeof database) => Promise<unknown>) =>
    run(database),
  )
  database.userBlock.findMany.mockResolvedValue([])
  database.userBlock.findFirst.mockResolvedValue(null)
  database.performanceScale.findFirst.mockResolvedValue(null)
  database.customFieldCategory.findUnique.mockResolvedValue(null)
  database.customFieldCategory.aggregate.mockResolvedValue({ _max: { displayOrder: null } })
  database.customFieldCategory.create.mockResolvedValue({ id })
  database.game.findMany.mockResolvedValue([])
  database.release.findFirst.mockResolvedValue(null)
  database.release.create.mockResolvedValue({ id })
  database.listing.findMany.mockResolvedValue([])
  database.listing.count.mockResolvedValue(0)
  database.vote.findMany.mockResolvedValue([])
  database.verifiedDeveloper.findUnique.mockResolvedValue(null)
})

function expectNoDatabaseCalls() {
  expect(transaction).not.toHaveBeenCalled()
  for (const model of Object.values(database)) {
    for (const operation of Object.values(model)) expect(operation).not.toHaveBeenCalled()
  }
}

it.each([1.5, 2 ** 31, -(2 ** 31) - 1])(
  'rejects the category order %s of a reorder before database access',
  async (displayOrder) => {
    await expect(categories.updateOrder([{ id, displayOrder }])).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
    expectNoDatabaseCalls()
  },
)

describe('preserved stored integer contracts', () => {
  it('rejects an oversized TGDB lookup batch before database access', async () => {
    await expect(
      games.checkExistingByTgdbIds({
        tgdbGameIds: Array.from({ length: PAGINATION.MAX_LIMIT + 1 }, (_, index) => index),
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    expectNoDatabaseCalls()
  })

  it.each([0, PAGINATION.MAX_LIMIT])('accepts a TGDB lookup batch of %s IDs', async (size) => {
    await games.checkExistingByTgdbIds({
      tgdbGameIds: Array.from({ length: size }, (_, index) => index),
    })
    expect(database.game.findMany).toHaveBeenCalledOnce()
  })

  it.each([-2_147_483_648, -1, 0, 2_147_483_647])(
    'passes signed ID %s to Prisma unchanged',
    async (value) => {
      const scale = { id: value, label: 'Test', rank: value, description: null }
      database.performanceScale.findUnique.mockResolvedValue(scale)
      expect(await performance.byId({ id: value })).toEqual(scale)
      expect(database.performanceScale.findUnique).toHaveBeenCalledExactlyOnceWith({
        where: { id: value },
      })
      database.performanceScale.create.mockResolvedValue(scale)
      expect(await performance.create({ label: 'Test', rank: value })).toEqual({ id: value })
      expect(database.performanceScale.create).toHaveBeenCalledWith({
        data: { label: 'Test', rank: value },
      })
      expect(
        CreateCustomFieldCategorySchema.parse({ emulatorId: id, name: 'Test', displayOrder: value })
          .displayOrder,
      ).toBe(value)
      expect(CreateGameSchema.parse({ ...gameInput, tgdbGameId: value }).tgdbGameId).toBe(value)
    },
  )

  it('retains order defaults and partial updates without replacing omitted fields', async () => {
    await categories.create({ emulatorId: id, name: 'Test' })
    expect(database.customFieldCategory.create).toHaveBeenCalledWith({
      data: { emulatorId: id, name: 'Test', displayOrder: 0 },
      select: expect.any(Object),
    })
    database.customFieldCategory.findUnique.mockResolvedValue({ id, emulatorId: id })
    await categories.update({ id })
    expect(database.customFieldCategory.update).toHaveBeenCalledWith({
      where: { id },
      data: { name: undefined, displayOrder: undefined },
      select: expect.any(Object),
    })
  })

  it('preserves nullable game IDs and bookmark defaults', () => {
    expect(CreateGameSchema.parse({ ...gameInput, tgdbGameId: null }).tgdbGameId).toBeNull()
    expect(CreateGameSchema.parse(gameInput)).not.toHaveProperty('tgdbGameId')
    expect(BookmarkFiltersSchema.parse({})).toMatchObject({
      performanceIds: [],
      memoryMin: null,
      memoryMax: null,
    })
  })

  it('keeps existing positive domains and their representable upper bound', async () => {
    await releases.create({ ...releaseInput, versionCode: 2_147_483_647 })
    expect(database.release.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ versionCode: 2_147_483_647, sizeBytes: BigInt(1) }),
      }),
    )
    expect(
      BookmarkFiltersSchema.parse({
        performanceIds: [2_147_483_647],
        memoryMin: 1,
        memoryMax: 2_147_483_647,
      }),
    ).toMatchObject({ performanceIds: [2_147_483_647], memoryMin: 1, memoryMax: 2_147_483_647 })
    for (const value of [-1, 0]) {
      expect(BookmarkFiltersSchema.safeParse({ performanceIds: [value] }).success).toBe(false)
      expect(BookmarkFiltersSchema.safeParse({ memoryMin: value }).success).toBe(false)
      expect(
        AdminPublishLatestSchema.safeParse({ ...releaseInput, versionCode: value }).success,
      ).toBe(false)
    }
  })

  it.each(['-2147483648', '-1', '0', '2.0', '2e2', '0x10', ''])(
    'retains mobile numeric-string conversion for %j',
    async (value) => {
      expect(
        GetMobileHandheldReportsSchema.parse({ performanceIds: [value] }).performanceIds,
      ).toEqual([Number(value)])
      await mobile.get({ performanceIds: [value] })
      expect(database.listing.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([{ performanceId: { in: [Number(value)] } }]),
          }),
        }),
      )
    },
  )

  it.each(['1.5', '2147483648', '-2147483649', 'Infinity', 'invalid'])(
    'rejects mobile numeric string %j before database access',
    async (value) => {
      await expect(mobile.get({ performanceIds: [value] })).rejects.toMatchObject({
        code: 'BAD_REQUEST',
      })
      expectNoDatabaseCalls()
    },
  )
})
