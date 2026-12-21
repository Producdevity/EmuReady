import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  GetListingBookmarksSchema,
  GetPcListingBookmarksSchema,
} from '@/features/bookmarks/shared/bookmark.schemas'
import { prisma } from '@/server/db'
import { Role } from '@orm'
import { BookmarkRepository } from './bookmark.repository'

const mocks = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  listingBookmark: { findMany: vi.fn(), count: vi.fn() },
  pcListingBookmark: { findMany: vi.fn(), count: vi.fn() },
  userBlock: { findMany: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: mocks }))

const userId = '00000000-0000-4000-a000-000000000001'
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

it('hides bookmark counts before querying either saved-report total', async () => {
  await expect(
    new BookmarkRepository(prisma).counts(userId, { requestingUserId: 'another-user' }),
  ).resolves.toEqual({ visibility: 'hidden' })
  expect(mocks.listingBookmark.count).not.toHaveBeenCalled()
  expect(mocks.pcListingBookmark.count).not.toHaveBeenCalled()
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

  it('hides private bookmarks before querying saved reports', async () => {
    await expect(
      list({ userId, systemIds: [userId] }, { requestingUserId: 'another-user' }),
    ).resolves.toMatchObject({ visibility: 'hidden' })
    expect(model().findMany).not.toHaveBeenCalled()
    expect(model().count).not.toHaveBeenCalled()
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
