import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { ApprovalStatus, RelationshipStatus, Role } from '@orm'
import { mobileSocialRouter } from './social'
import type { Prisma } from '@orm/client'

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn() },
  userBan: { findFirst: vi.fn() },
  userBlock: { findMany: vi.fn(), findFirst: vi.fn() },
  userFollow: {
    findUnique: vi.fn(),
    findMany: vi.fn<(query: Prisma.UserFollowFindManyArgs) => Promise<unknown[]>>(),
    count: vi.fn<(query: Prisma.UserFollowCountArgs) => Promise<number>>(),
  },
  userRelationship: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
  listing: { findMany: vi.fn(), count: vi.fn() },
  pcListing: {
    findMany: vi.fn<(query: Prisma.PcListingFindManyArgs) => Promise<unknown[]>>(),
    count: vi.fn(),
  },
}))
vi.mock('@/server/db', () => ({ prisma: db }))

const reader = crypto.randomUUID()
const userId = crypto.randomUUID()
const requestId = crypto.randomUUID()
const person = { id: userId, name: 'Sam', profileImage: null }
const extra = { ...person, email: 'private@example.invalid', trustScore: 10, role: Role.USER }
const createdAt = new Date()

function caller(id: string | null = reader, role: Role = Role.USER) {
  return mobileSocialRouter.createCaller({
    prisma,
    apiKey: null,
    viewerId: id,
    headers: new Headers(),
    session: id
      ? { user: { id, role, email: null, name: null, permissions: [], showNsfw: false } }
      : null,
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  db.user.findUnique.mockResolvedValue({ id: userId, userBans: [], settings: null })
  db.userBlock.findMany.mockResolvedValue([])
  db.userBlock.findFirst.mockResolvedValue(null)
  db.userBan.findFirst.mockResolvedValue(null)
  db.userRelationship.findFirst.mockResolvedValue(null)
  db.userRelationship.count.mockResolvedValue(0)
  db.userFollow.findUnique.mockResolvedValue(null)
  db.userFollow.count.mockResolvedValue(0)
})

describe('mobile social profiles', () => {
  it('omits viewer-only status and never counts a hidden list', async () => {
    db.user.findUnique.mockResolvedValue({ userBans: [], settings: { followersVisible: false } })
    const api = caller(null)
    expect(await api.profile({ userId })).toEqual({
      followersVisible: false,
      followingVisible: true,
      followersCount: null,
      followingCount: 0,
      isFollowing: false,
      canFollow: false,
      canSendFriendRequest: false,
    })
    expect(db.userFollow.count).toHaveBeenCalledTimes(1)
    expect(db.userRelationship.findFirst).not.toHaveBeenCalled()
    expect(await api.followers({ userId })).toEqual({ visibility: 'hidden' })
    expect(db.userFollow.findMany).not.toHaveBeenCalled()
  })

  it('uses the owner and moderator exceptions for a private profile', async () => {
    db.user.findUnique.mockResolvedValue({
      userBans: [],
      settings: { profilePublic: false, followingVisible: false },
    })
    expect(await caller().following({ userId })).toEqual({ visibility: 'hidden' })
    for (const api of [caller(userId), caller(reader, Role.MODERATOR)]) {
      expect(await api.profile({ userId })).toMatchObject({
        followersVisible: true,
        followingVisible: true,
      })
    }
  })

  it.each([
    [null, { status: 'none' }],
    [{ id: requestId, status: RelationshipStatus.PENDING, senderId: reader }, { status: 'sent' }],
    [
      { id: requestId, status: RelationshipStatus.PENDING, senderId: userId },
      { status: 'received', requestId },
    ],
    [
      { id: requestId, status: RelationshipStatus.ACCEPTED, senderId: reader },
      { status: 'friends' },
    ],
  ])('maps the relationship %o', async (relationship, expected) => {
    db.userRelationship.findFirst.mockResolvedValue(relationship)
    db.userFollow.findUnique.mockResolvedValue({ id: 'edge' })
    const result = await caller().profile({ userId })
    expect(result.friendStatus).toEqual(expected)
    expect(result.isFollowing).toBe(true)
    expect(result.canFollow).toBe(true)
    expect(result.canSendFriendRequest).toBe(relationship === null)
  })

  it.each<'followers' | 'following'>(['followers', 'following'])(
    'resolves %s in one batch and exposes only public fields',
    async (direction) => {
      const other = { ...person, id: crypto.randomUUID(), name: null }
      const field = direction === 'followers' ? 'follower' : 'following'
      db.userFollow.findMany
        .mockResolvedValueOnce([{ [field]: extra }, { [field]: other }])
        .mockResolvedValueOnce([{ followingId: other.id }])
      db.userFollow.count.mockResolvedValue(4)
      db.user.findMany.mockResolvedValue([{ id: userId }])
      const result = await caller()[direction]({ userId, search: 'sam', page: 2, limit: 2 })
      expect(result).toEqual({
        visibility: 'visible',
        items: [
          { ...person, isFollowing: false, canFollow: true },
          { ...other, isFollowing: true, canFollow: false },
        ],
        pagination: {
          total: 4,
          page: 2,
          limit: 2,
          offset: 2,
          pages: 2,
          hasNextPage: false,
          hasPreviousPage: true,
        },
      })
      expect(db.userFollow.findMany).toHaveBeenCalledTimes(2)
    },
  )

  it('applies the same reciprocal privacy filter to each list and its profile count', async () => {
    db.userFollow.findMany.mockResolvedValue([])
    const api = caller(null)
    await api.profile({ userId })
    await api.followers({ userId })
    await api.following({ userId })
    for (const [index, field, setting] of [
      [0, 'follower', 'followingVisible'],
      [1, 'following', 'followersVisible'],
    ] satisfies [number, string, string][]) {
      const privacy = {
        [field]: {
          AND: { NOT: { settings: { OR: [{ profilePublic: false }, { [setting]: false }] } } },
        },
      }
      expect(db.userFollow.findMany.mock.calls[index][0].where).toMatchObject(privacy)
      expect(db.userFollow.count.mock.calls[index][0].where).toMatchObject(privacy)
      expect(db.userFollow.count.mock.calls[index + 2][0].where).toMatchObject(privacy)
    }
  })

  it('uses false without reading follow status on a signed-out page', async () => {
    db.userFollow.findMany.mockResolvedValue([{ following: extra }])
    db.userFollow.count.mockResolvedValue(1)
    expect(await caller(null).following({ userId })).toMatchObject({
      visibility: 'visible',
      items: [{ ...person, isFollowing: false, canFollow: false }],
    })
    expect(db.userFollow.findMany).toHaveBeenCalledTimes(1)
  })

  it('rejects blocked and banned profiles before reading relationships', async () => {
    for (const [blockerId, blockedId] of [
      [reader, userId],
      [userId, reader],
    ]) {
      db.userBlock.findMany.mockResolvedValue([{ blockerId, blockedId }])
      await expect(caller().profile({ userId })).rejects.toMatchObject({ code: 'FORBIDDEN' })
      await expect(caller().followers({ userId })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    }
    db.user.findUnique.mockResolvedValue({ userBans: [{ id: 'ban' }] })
    await expect(caller(null).profile({ userId })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(db.userFollow.count).not.toHaveBeenCalled()
    expect(db.userRelationship.findFirst).not.toHaveBeenCalled()
  })
})

describe('mobile connections and activity', () => {
  it('requires a user session for private reads', async () => {
    const api = caller(null)
    for (const call of [
      () => api.friends(),
      () => api.friendRequests({ direction: 'received' }),
      () => api.feed(),
    ])
      await expect(call()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  })

  it('returns the other person only', async () => {
    const api = caller()
    db.user.findMany.mockResolvedValue([extra])
    db.user.count.mockResolvedValue(1)
    db.userRelationship.findMany.mockResolvedValue([{ id: requestId, createdAt, sender: extra }])
    db.userRelationship.count.mockResolvedValue(1)
    expect((await api.friends()).items).toEqual([person])
    expect((await api.friendRequests({ direction: 'received' })).items).toEqual([
      { id: requestId, createdAt, user: person },
    ])
    db.userRelationship.findMany.mockResolvedValue([{ id: requestId, createdAt, receiver: extra }])
    expect((await api.friendRequests({ direction: 'sent' })).items).toEqual([
      { id: requestId, createdAt, user: person },
    ])
  })

  it('hides actions disabled in settings', async () => {
    db.user.findUnique.mockResolvedValue({
      userBans: [],
      settings: { allowFollows: false, allowFriendRequests: false },
    })
    const api = caller()
    expect(await api.profile({ userId })).toMatchObject({
      canFollow: false,
      canSendFriendRequest: false,
    })
  })

  it('only offers new actions to an eligible reader', async () => {
    expect(await caller().profile({ userId })).toMatchObject({
      canFollow: true,
      canSendFriendRequest: true,
    })
    expect(await caller(userId).profile({ userId })).toMatchObject({
      canFollow: false,
      canSendFriendRequest: false,
    })
    db.userBan.findFirst.mockResolvedValue({ id: 'ban' })
    expect(await caller().profile({ userId })).toMatchObject({
      canFollow: false,
      canSendFriendRequest: false,
    })
  })

  it('keeps staff profile access separate from interaction permissions', async () => {
    db.userBlock.findFirst.mockResolvedValue({ id: 'block' })
    expect(await caller(reader, Role.MODERATOR).profile({ userId })).toMatchObject({
      followersVisible: true,
      canFollow: false,
      canSendFriendRequest: false,
    })
  })

  it('does not offer a second request after an outgoing decline', async () => {
    db.userRelationship.count.mockResolvedValue(1)
    expect(await caller().profile({ userId })).toMatchObject({
      canSendFriendRequest: false,
      friendStatus: { status: 'none' },
    })
  })

  it('rejects missing profiles before querying their lists', async () => {
    db.user.findUnique.mockResolvedValue(null)
    const api = caller()
    for (const read of [api.profile, api.followers, api.following]) {
      await expect(read({ userId })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    }
    expect(db.userFollow.findMany).not.toHaveBeenCalled()
  })

  it('keeps navigation and display fields for both kinds of report', async () => {
    const hardware = { modelName: 'Model', brand: { name: 'Brand' } }
    const data = {
      id: crypto.randomUUID(),
      createdAt,
      author: person,
      game: { id: crypto.randomUUID(), title: 'Title', system: { name: 'System', key: null } },
      emulator: { name: 'Emulator' },
      performance: { label: 'Good', rank: 2 },
    }
    const source = {
      ...data,
      author: extra,
      notes: 'private',
      performance: { ...data.performance, description: 'detail' },
    }
    db.listing.findMany.mockResolvedValue([{ ...source, device: hardware }])
    db.pcListing.findMany.mockResolvedValue([{ ...source, cpu: hardware, gpu: null }])
    db.listing.count.mockResolvedValue(1)
    db.pcListing.count.mockResolvedValue(1)
    expect((await caller().feed()).items).toEqual([
      { type: 'listing', data: { ...data, device: hardware } },
      { type: 'pcListing', data: { ...data, cpu: hardware, gpu: null } },
    ])
  })

  it('defaults to the first page of followed authors across both report kinds', async () => {
    db.listing.findMany.mockResolvedValue([])
    db.pcListing.findMany.mockResolvedValue([])
    db.listing.count.mockResolvedValue(0)
    db.pcListing.count.mockResolvedValue(0)
    const api = caller()
    expect(await api.feed()).toMatchObject({
      items: [],
      pagination: { page: 1, limit: 20, total: 0 },
    })
    for (const reports of [db.listing, db.pcListing]) {
      expect(reports.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: ApprovalStatus.APPROVED,
            deletedAt: null,
            game: { status: ApprovalStatus.APPROVED, isErotic: false },
            author: {
              is: expect.objectContaining({
                followers: { some: { followerId: reader } },
                NOT: { settings: { showActivityInFeed: false } },
              }),
            },
          }),
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        }),
      )
    }
  })

  it('fetches details only for the selected mixed page when sort keys tie', async () => {
    const key = { id: crypto.randomUUID(), createdAt }
    const report = {
      ...key,
      author: person,
      game: { id: crypto.randomUUID(), title: 'Title', system: { name: 'System', key: null } },
      emulator: { name: 'Emulator' },
      performance: { label: 'Good', rank: 2 },
      cpu: { modelName: 'Model', brand: { name: 'Brand' } },
      gpu: null,
    }
    db.listing.findMany.mockResolvedValueOnce([key])
    db.pcListing.findMany.mockResolvedValueOnce([key]).mockResolvedValueOnce([report])
    db.listing.count.mockResolvedValue(1)
    db.pcListing.count.mockResolvedValue(1)
    const page = await caller().feed({ page: 2, limit: 1, scope: 'community' })
    expect(page.items).toEqual([{ type: 'pcListing', data: report }])
    expect(page.pagination.total).toBe(2)
    expect(db.listing.findMany).toHaveBeenCalledTimes(1)
    expect(db.pcListing.findMany).toHaveBeenCalledTimes(2)
    expect(db.pcListing.findMany.mock.calls[0][0]).toMatchObject({
      select: { id: true, createdAt: true },
      take: 2,
    })
    expect(db.pcListing.findMany.mock.calls[1][0].where).toEqual({
      ...db.pcListing.findMany.mock.calls[0][0].where,
      id: { in: [key.id] },
    })
  })

  it('validates pagination before reading', async () => {
    await expect(caller().feed({ page: Number.MAX_SAFE_INTEGER })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
    await expect(caller().friends({ limit: 101 })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(caller().followers({ userId, page: 0 })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
    expect(db.user.findUnique).not.toHaveBeenCalled()
    expect(db.listing.findMany).not.toHaveBeenCalled()
  })
})
