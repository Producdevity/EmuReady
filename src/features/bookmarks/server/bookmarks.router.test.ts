import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { ApprovalStatus, Role } from '@orm'
import { bookmarksRouter } from './bookmarks.router'
import type * as queryBuilders from '@/server/utils/query-builders'

const database = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  userBlock: { findMany: vi.fn() },
  listing: { findUnique: vi.fn() },
  pcListing: { findUnique: vi.fn() },
  listingBookmark: { findMany: vi.fn(), count: vi.fn(), upsert: vi.fn() },
  pcListingBookmark: { findMany: vi.fn(), count: vi.fn(), upsert: vi.fn() },
}))

vi.mock('@/server/db', () => ({ prisma: database }))
vi.mock('@/server/utils/query-builders', async (importOriginal) => ({
  ...(await importOriginal<typeof queryBuilders>()),
  isUserBanned: async () => false,
}))

const ownerId = '00000000-0000-4000-a000-000000000001'
const reportId = '00000000-0000-4000-a000-000000000002'
const viewerId = '00000000-0000-4000-a000-000000000003'
const brand = { id: ownerId, name: 'Brand' }
const reportOfDeletedAuthor = {
  id: reportId,
  createdAt: new Date(),
  status: ApprovalStatus.APPROVED,
  successRate: 0,
  upvoteCount: 0,
  voteCount: 0,
  _count: { comments: 0 },
  author: null,
  game: {
    id: ownerId,
    title: 'Mario',
    imageUrl: null,
    boxartUrl: null,
    bannerUrl: null,
    system: { id: ownerId, name: 'Nintendo Switch 2', key: 'nintendo_switch_2' },
  },
  emulator: { id: ownerId, name: 'NX', logo: null },
  performance: { id: 1, label: 'Perfect', rank: 1, description: null },
}

function caller(viewer?: { id: string; role?: Role }) {
  return bookmarksRouter.createCaller({
    prisma,
    headers: new Headers(),
    session: viewer
      ? {
          user: {
            id: viewer.id,
            email: null,
            name: null,
            role: viewer.role ?? Role.USER,
            permissions: [],
            showNsfw: false,
          },
        }
      : null,
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  const approved = { id: reportId, status: ApprovalStatus.APPROVED }
  database.user.findUnique.mockResolvedValue({ settings: { bookmarksVisible: true } })
  database.userBlock.findMany.mockResolvedValue([])
  database.listing.findUnique.mockResolvedValue(approved)
  database.pcListing.findUnique.mockResolvedValue(approved)
  database.listingBookmark.count.mockResolvedValue(1)
  database.pcListingBookmark.count.mockResolvedValue(1)
  database.listingBookmark.findMany.mockResolvedValue([
    {
      id: reportId,
      createdAt: new Date(),
      listing: {
        ...reportOfDeletedAuthor,
        device: { id: ownerId, modelName: 'Device', brand },
      },
    },
  ])
  database.pcListingBookmark.findMany.mockResolvedValue([
    {
      id: reportId,
      createdAt: new Date(),
      pcListing: {
        ...reportOfDeletedAuthor,
        cpu: { id: ownerId, modelName: 'CPU', brand },
        gpu: null,
      },
    },
  ])
})

describe.each(['getListingBookmarks', 'getPcListingBookmarks', 'getCounts'] as const)(
  '%s',
  (procedure) => {
    const input = { userId: ownerId }

    it('hides the bookmarks of a user who did not make them public', async () => {
      database.user.findUnique.mockResolvedValue({ settings: null })

      await expect(caller()[procedure](input)).resolves.toEqual({ visibility: 'hidden' })
      await expect(caller({ id: viewerId })[procedure](input)).resolves.toEqual({
        visibility: 'hidden',
      })
    })

    it('hides public bookmarks from a user the owner blocked', async () => {
      database.userBlock.findMany.mockResolvedValue([{ blockerId: ownerId, blockedId: viewerId }])

      await expect(caller({ id: viewerId })[procedure](input)).resolves.toEqual({
        visibility: 'hidden',
      })
    })

    it('shows private bookmarks to their owner and to moderators', async () => {
      database.user.findUnique.mockResolvedValue({ settings: { bookmarksVisible: false } })

      for (const viewer of [{ id: ownerId }, { id: viewerId, role: Role.MODERATOR }]) {
        await expect(caller(viewer)[procedure](input)).resolves.toMatchObject({
          visibility: 'visible',
        })
      }
    })
  },
)

it('keeps saved reports of both kinds readable after their author was deleted', async () => {
  await expect(caller().getListingBookmarks({ userId: ownerId })).resolves.toMatchObject({
    visibility: 'visible',
    items: [{ listing: { id: reportId, author: null } }],
    pagination: { total: 1 },
  })
  await expect(caller().getPcListingBookmarks({ userId: ownerId })).resolves.toMatchObject({
    visibility: 'visible',
    items: [{ pcListing: { id: reportId, author: null } }],
    pagination: { total: 1 },
  })
})

it('saves a report for the signed-in user, whatever user the input names', async () => {
  const input = { reportType: 'handheld' as const, reportId, userId: viewerId }

  await expect(caller({ id: ownerId }).bookmark(input)).resolves.toEqual({ success: true })
  expect(database.listingBookmark.upsert).toHaveBeenCalledWith(
    expect.objectContaining({ create: { userId: ownerId, listingId: reportId } }),
  )
})
