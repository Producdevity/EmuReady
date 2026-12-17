import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  GetListingBookmarksSchema,
  GetPcListingBookmarksSchema,
} from '@/features/bookmarks/shared/bookmark.schemas'
import { prisma } from '@/server/db'
import { ApprovalStatus, Role } from '@orm'
import { BookmarkRepository } from './bookmark.repository'

const mocks = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  listingBookmark: { findMany: vi.fn(), count: vi.fn() },
  pcListingBookmark: { findMany: vi.fn(), count: vi.fn() },
  userBlock: { findMany: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: mocks }))

const userId = '00000000-0000-4000-a000-000000000001'
const entityId = '00000000-0000-4000-a000-000000000002'
const owner = { requestingUserId: userId }

beforeEach(() => {
  vi.resetAllMocks()
  mocks.userBlock.findMany.mockResolvedValue([])
  mocks.user.findUnique.mockResolvedValue({ settings: { bookmarksVisible: false } })
  mocks.listingBookmark.findMany.mockResolvedValue([])
  mocks.listingBookmark.count.mockResolvedValue(13)
  mocks.pcListingBookmark.findMany.mockResolvedValue([])
  mocks.pcListingBookmark.count.mockResolvedValue(13)
})

it('counts only approved reports with approved games for the visible profile tabs', async () => {
  await new BookmarkRepository(prisma).counts(userId, owner)
  expect(mocks.listingBookmark.count).toHaveBeenCalledWith({
    where: {
      userId,
      listing: { status: ApprovalStatus.APPROVED, game: { status: ApprovalStatus.APPROVED } },
    },
  })
  expect(mocks.pcListingBookmark.count).toHaveBeenCalledWith({
    where: {
      userId,
      pcListing: { status: ApprovalStatus.APPROVED, game: { status: ApprovalStatus.APPROVED } },
    },
  })
})

it('hides bookmark counts before querying either saved-report total', async () => {
  await expect(
    new BookmarkRepository(prisma).counts(userId, { requestingUserId: 'another-user' }),
  ).resolves.toEqual({ visibility: 'hidden' })
  expect(mocks.listingBookmark.count).not.toHaveBeenCalled()
  expect(mocks.pcListingBookmark.count).not.toHaveBeenCalled()
})

it('leaves block partners out of bookmark counts, matching the lists', async () => {
  mocks.userBlock.findMany.mockResolvedValue([{ blockerId: 'blocked-author', blockedId: userId }])
  await new BookmarkRepository(prisma).counts(userId, owner)
  const report = {
    status: ApprovalStatus.APPROVED,
    game: { status: ApprovalStatus.APPROVED },
    NOT: { author: { id: { in: ['blocked-author'] } } },
  }
  expect(mocks.listingBookmark.count).toHaveBeenCalledWith({ where: { userId, listing: report } })
  expect(mocks.pcListingBookmark.count).toHaveBeenCalledWith({
    where: { userId, pcListing: report },
  })
})

it('hides the bookmark counts of a block partner', async () => {
  mocks.user.findUnique.mockResolvedValue({ settings: { bookmarksVisible: true } })
  mocks.userBlock.findMany.mockResolvedValue([{ blockerId: userId, blockedId: 'viewer' }])
  await expect(
    new BookmarkRepository(prisma).counts(userId, { requestingUserId: 'viewer' }),
  ).resolves.toEqual({ visibility: 'hidden' })
  expect(mocks.listingBookmark.count).not.toHaveBeenCalled()
  expect(mocks.pcListingBookmark.count).not.toHaveBeenCalled()
})

describe.each(['handheld', 'pc'] as const)('%s bookmark browsing', (variant) => {
  function list(input: Parameters<typeof GetListingBookmarksSchema.parse>[0], context = owner) {
    const repository = new BookmarkRepository(prisma)
    return variant === 'handheld'
      ? repository.list(GetListingBookmarksSchema.parse(input), context)
      : repository.pcList(GetPcListingBookmarksSchema.parse(input), context)
  }
  function model() {
    return variant === 'handheld' ? mocks.listingBookmark : mocks.pcListingBookmark
  }
  const relation = variant === 'handheld' ? 'listing' : 'pcListing'

  it('combines title, system, emulator, performance and hardware filters for rows and totals', async () => {
    const result = await list({
      userId,
      page: 2,
      limit: 12,
      search: 'Mario',
      systemIds: [entityId],
      emulatorIds: [entityId],
      performanceIds: [1],
      deviceIds: [entityId],
      socIds: [entityId],
      cpuIds: [entityId],
      gpuIds: [entityId],
      memoryMin: 16,
      memoryMax: 32,
      sortField: 'title',
      sortDirection: 'asc',
    })
    const where = {
      userId,
      [relation]: {
        status: ApprovalStatus.APPROVED,
        game: {
          status: ApprovalStatus.APPROVED,
          title: { contains: 'Mario', mode: 'insensitive' },
          systemId: { in: [entityId] },
        },
        emulatorId: { in: [entityId] },
        performanceId: { in: [1] },
        ...(variant === 'handheld'
          ? { deviceId: { in: [entityId] }, device: { socId: { in: [entityId] } } }
          : {
              cpuId: { in: [entityId] },
              gpuId: { in: [entityId] },
              memorySize: { gte: 16, lte: 32 },
            }),
      },
    }
    expect(model().findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where,
        skip: 12,
        take: 12,
        orderBy: [{ [relation]: { game: { title: 'asc' } } }, { id: 'asc' }],
      }),
    )
    expect(model().count).toHaveBeenCalledWith({ where })
    expect(result).toMatchObject({ visibility: 'visible', pagination: { total: 13, pages: 2 } })
  })

  it('requires approved games even without title or system filters', async () => {
    await list({ userId })
    const where = expect.objectContaining({
      [relation]: expect.objectContaining({ game: { status: ApprovalStatus.APPROVED } }),
    })
    expect(model().findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(model().count).toHaveBeenCalledWith({ where })
  })

  it.each([
    ['savedAt', { createdAt: 'desc' }],
    ['performance', { [relation]: { performance: { rank: 'desc' } } }],
    ['successRate', { [relation]: { successRate: 'desc' } }],
  ])('orders by %s with a stable tie-breaker', async (sortField, expected) => {
    await list({ userId, sortField })
    expect(model().findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: [expected, { id: 'asc' }] }),
    )
  })

  it('hides private bookmarks before querying saved reports', async () => {
    await expect(
      list({ userId, systemIds: [entityId] }, { requestingUserId: 'another-user' }),
    ).resolves.toMatchObject({ visibility: 'hidden' })
    expect(model().findMany).not.toHaveBeenCalled()
    expect(model().count).not.toHaveBeenCalled()
  })

  it('leaves out saved reports authored by block partners', async () => {
    mocks.userBlock.findMany.mockResolvedValue([{ blockerId: 'blocked-author', blockedId: userId }])
    await list({ userId })
    const where = expect.objectContaining({
      [relation]: expect.objectContaining({
        NOT: { author: { id: { in: ['blocked-author'] } } },
      }),
    })
    expect(model().findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(model().count).toHaveBeenCalledWith({ where })
  })

  it('hides the bookmarks of a block partner', async () => {
    mocks.user.findUnique.mockResolvedValue({ settings: { bookmarksVisible: true } })
    mocks.userBlock.findMany.mockResolvedValue([{ blockerId: userId, blockedId: 'viewer' }])
    await expect(list({ userId }, { requestingUserId: 'viewer' })).resolves.toMatchObject({
      visibility: 'hidden',
    })
    expect(model().findMany).not.toHaveBeenCalled()
    expect(model().count).not.toHaveBeenCalled()
  })

  it('preserves moderator access to private bookmarks', async () => {
    const repository = new BookmarkRepository(prisma)
    const input = GetListingBookmarksSchema.parse({ userId })
    const context = { requestingUserRole: Role.MODERATOR }
    const result =
      variant === 'handheld'
        ? await repository.list(input, context)
        : await repository.pcList(input, context)
    expect(result.visibility).toBe('visible')
    expect(mocks.user.findUnique).not.toHaveBeenCalled()
  })
})
