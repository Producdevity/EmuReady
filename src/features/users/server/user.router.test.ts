import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GetUserByIdSchema } from '@/features/users/shared/user.schemas'
import { prisma } from '@/server/db'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { PERMISSIONS } from '@/utils/permission-system'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  PcOs,
  Role,
  TailwindColor,
} from '@orm'
import { lockUserRole } from '@orm/sql'
import { evaluateProfileAccess } from './profile-access.service'
import { UserRepository } from './user.repository'
import { createUsersRouter } from './user.router'
import { UserService } from './user.service'

const deleteAccount = vi.fn<ConstructorParameters<typeof UserService>[1]>()
const usersRouter = createUsersRouter(
  (client) =>
    new UserService(
      new UserRepository(client),
      deleteAccount,
      new UserBlockRepository(client),
      new VerifiedDeveloperRepository(client),
    ),
)

const database = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  listing: { findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
  pcListing: { findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
  vote: { findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
  pcListingVote: { findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
  trustActionLog: { findMany: vi.fn(), count: vi.fn() },
  game: { groupBy: vi.fn() },
  verifiedDeveloper: { findUnique: vi.fn() },
  userBlock: { findMany: vi.fn() },
  notificationEvent: { create: vi.fn() },
  $queryRawTyped: vi.fn(),
  $transaction: vi.fn(),
}))
const effects = vi.hoisted(() => ({
  invalidate: vi.fn(),
  syncRole: vi.fn(),
  updateClerk: vi.fn(),
}))
vi.mock('@/server/db', () => ({ prisma: database }))
vi.mock('@/server/cache/invalidation', () => ({ invalidateUser: effects.invalidate }))
vi.mock('@/server/utils/roleSync', () => ({ publishRoleToClerk: effects.syncRole }))
vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(),
  clerkClient: async () => ({ users: { updateUser: effects.updateClerk } }),
}))

const userId = '00000000-0000-4000-a000-000000000001'
const targetId = '00000000-0000-4000-a000-000000000002'
const targetClerkId = 'user_clerk_target'
const createdAt = new Date('2026-11-01T12:00:00.000Z')
const profile = {
  id: targetId,
  name: 'Contributor',
  profileImage: null,
  bio: null,
  role: Role.USER,
  trustScore: 10,
  createdAt,
  userBadges: [
    {
      id: targetId,
      assignedAt: createdAt,
      color: TailwindColor.blue,
      badge: { id: targetId, name: 'Contributor', description: null, color: '#3B82F6', icon: null },
    },
  ],
  _count: {
    listings: 1,
    pcListings: 1,
    submittedGames: 0,
    votes: 1,
    pcListingVotes: 0,
    comments: 0,
    pcListingComments: 0,
    followers: 0,
    following: 0,
  },
}
const device = { id: targetId, modelName: 'Odin 2', brand: { id: targetId, name: 'AYN' } }
const report = {
  id: targetId,
  createdAt,
  status: ApprovalStatus.APPROVED,
  successRate: 100,
  game: {
    title: 'Mario Kart World',
    system: { id: targetId, name: 'Nintendo Switch 2', key: 'nintendo_switch_2' },
  },
  emulator: { name: 'NX' },
  performance: { label: 'Perfect', rank: 1, description: null },
  voteCount: 1,
}

function caller(
  options: {
    userId?: string
    role?: Role
    permissions?: string[]
    anonymous?: boolean
    showNsfw?: boolean
  } = {},
) {
  return usersRouter.createCaller({
    prisma,
    headers: new Headers(),
    session: options.anonymous
      ? null
      : {
          user: {
            id: options.userId ?? userId,
            name: null,
            email: null,
            role: options.role ?? Role.USER,
            permissions: options.permissions ?? [],
            showNsfw: options.showNsfw ?? false,
          },
        },
  })
}

function accessRecord(
  settings: { profilePublic?: boolean; showVotingActivity?: boolean } = {},
  banned = false,
) {
  return {
    id: targetId,
    userBans: banned ? [{ id: targetId }] : [],
    settings: {
      profilePublic: true,
      showVotingActivity: true,
      allowFollows: true,
      allowFriendRequests: true,
      followersVisible: true,
      followingVisible: true,
      ...settings,
    },
  }
}

function preparePublicProfile(
  settings: { profilePublic?: boolean; showVotingActivity?: boolean } = {},
) {
  database.user.findUnique
    .mockResolvedValueOnce(accessRecord(settings))
    .mockResolvedValueOnce(profile)
}

beforeEach(() => {
  vi.resetAllMocks()
  database.$transaction.mockImplementation((operation: (tx: typeof database) => unknown) =>
    operation(database),
  )
  database.notificationEvent.create.mockResolvedValue({ id: 'event-1' })
  database.userBlock.findMany.mockResolvedValue([])
  deleteAccount.mockResolvedValue(undefined)
  database.listing.findMany.mockResolvedValue([])
  database.pcListing.findMany.mockResolvedValue([])
  database.vote.findMany.mockResolvedValue([])
  database.pcListingVote.findMany.mockResolvedValue([])
  database.trustActionLog.findMany.mockResolvedValue([])
  database.user.findMany.mockResolvedValue([])
  database.listing.count.mockResolvedValue(0)
  database.pcListing.count.mockResolvedValue(0)
  database.vote.count.mockResolvedValue(0)
  database.pcListingVote.count.mockResolvedValue(0)
  database.trustActionLog.count.mockResolvedValue(0)
  database.user.count.mockResolvedValue(1)
  database.listing.groupBy.mockResolvedValue([])
  database.pcListing.groupBy.mockResolvedValue([])
  database.game.groupBy.mockResolvedValue([])
  database.vote.groupBy.mockResolvedValue([])
  database.pcListingVote.groupBy.mockResolvedValue([])
  database.$queryRawTyped.mockResolvedValue([])
})

describe('user profile transport', () => {
  it('evaluates active-ban expiry against the time of each profile read', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      const repository = new UserRepository(prisma)
      for (const time of ['2026-11-01T12:00:00.000Z', '2026-11-02T12:00:00.000Z']) {
        const now = new Date(time)
        vi.setSystemTime(now)
        await repository.profileAccessRecord(targetId)
        const visibility = evaluateProfileAccess(accessRecord(), targetId, {
          currentUserRole: Role.MODERATOR,
        })
        if (!visibility.accessible) throw new Error('Expected moderator profile access')
        await repository.publicProfile(GetUserByIdSchema.parse({ userId: targetId }), visibility)
        for (const call of database.user.findUnique.mock.calls.slice(-2)) {
          expect(call[0]).toMatchObject({
            select: {
              userBans: {
                where: { isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
              },
            },
          })
        }
      }
    } finally {
      vi.useRealTimers()
    }
  })

  it('returns the existing session contract without internal settings', async () => {
    await expect(caller({ anonymous: true }).me()).resolves.toBeNull()
    const result = await caller().me()
    expect(result).toEqual({
      id: userId,
      name: null,
      email: null,
      role: Role.USER,
      permissions: [],
    })
    expect(database.user.findUnique).not.toHaveBeenCalled()
  })

  it('returns a preserved active ban after its issuing moderator was deleted', async () => {
    const ban = {
      id: targetId,
      reason: 'Existing moderation decision',
      expiresAt: null,
      bannedBy: null,
      createdAt,
    }
    database.user.findUnique
      .mockResolvedValueOnce(accessRecord({}, true))
      .mockResolvedValueOnce({ ...profile, userBans: [ban] })

    const result = await caller({ role: Role.MODERATOR }).getUserById({ userId: targetId })

    expect(result.userBans).toEqual([ban])
  })

  it('reads only consumed owner-profile fields using the authenticated ID', async () => {
    database.user.findUnique.mockResolvedValue({
      ...profile,
      id: userId,
      email: 'owner@example.com',
    })
    const result = await caller().getProfile()
    expect(result).not.toHaveProperty('_count')
    expect(result).not.toHaveProperty('userBadges')
    expect(database.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: userId },
        select: expect.not.objectContaining({
          listings: expect.anything(),
          votes: expect.anything(),
          submittedGames: expect.anything(),
        }),
      }),
    )
  })

  it('counts handheld and PC reports as contributions', async () => {
    database.user.findUnique.mockResolvedValue({
      ...profile,
      id: userId,
      email: 'owner@example.com',
    })
    const at = new Date('2026-11-01T12:00:00Z')
    database.listing.groupBy.mockResolvedValue([
      { authorId: userId, _count: { _all: 2 }, _max: { createdAt: at } },
    ])
    database.pcListing.groupBy.mockResolvedValue([
      { authorId: userId, _count: { _all: 3 }, _max: { createdAt: at } },
    ])

    const result = await caller().getProfile()

    expect(result.contributionCount).toBe(5)
  })

  it('returns a limited private profile without querying activity', async () => {
    preparePublicProfile({ profilePublic: false })
    const result = await caller().getUserById({ userId: targetId })
    expect(result.limitedProfile).toBe(true)
    expect(result.listings.items).toEqual([])
    expect(result.pcListings.items).toEqual([])
    expect(database.listing.findMany).not.toHaveBeenCalled()
    expect(database.vote.findMany).not.toHaveBeenCalled()
    expect(database.trustActionLog.findMany).not.toHaveBeenCalled()
    expect(database.$queryRawTyped).not.toHaveBeenCalled()
  })

  it.each([Role.USER, Role.MODERATOR])(
    'returns a minimal profile flagged as blocked when a %s viewer blocked the owner',
    async (role) => {
      preparePublicProfile()
      database.userBlock.findMany.mockResolvedValue([{ blockerId: userId, blockedId: targetId }])
      const result = await caller({ role }).getUserById({ userId: targetId })
      expect(result.limitedProfile).toBe(true)
      expect(result.blockedByViewer).toBe(true)
      expect(database.listing.findMany).not.toHaveBeenCalled()
      expect(database.vote.findMany).not.toHaveBeenCalled()
    },
  )

  it('rejects the profile when the owner blocked the viewer', async () => {
    preparePublicProfile()
    database.userBlock.findMany.mockResolvedValue([{ blockerId: targetId, blockedId: userId }])
    await expect(caller().getUserById({ userId: targetId })).rejects.toThrow(
      'This user profile is not accessible.',
    )
    expect(database.listing.findMany).not.toHaveBeenCalled()
  })

  it('hides votes on reports by block partners from the profile activity', async () => {
    preparePublicProfile()
    database.userBlock.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ blockerId: 'someone-else', blockedId: userId }])
    await caller().getUserById({ userId: targetId })
    expect(database.vote.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          listing: expect.objectContaining({
            AND: [{ NOT: { author: { id: { in: ['someone-else'] } } } }],
          }),
        }),
      }),
    )
  })

  it.each([Role.USER, Role.MODERATOR])('preserves report visibility for %s', async (role) => {
    preparePublicProfile()
    await caller({ role }).getUserById({
      userId: targetId,
      listingsPage: 2,
      listingsSearch: 'Mario',
      pcListingsPage: 3,
    })
    expect(database.listing.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          authorId: targetId,
          status: role === Role.USER ? ApprovalStatus.APPROVED : undefined,
          game: { isErotic: false },
        }),
        skip: 12,
        take: 12,
      }),
    )
    expect(database.pcListing.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          authorId: targetId,
          status: role === Role.USER ? ApprovalStatus.APPROVED : undefined,
        }),
        skip: 24,
        take: 12,
      }),
    )
  })

  it.each([
    { role: Role.USER, showNsfw: false },
    { role: Role.USER, showNsfw: true },
    { role: Role.MODERATOR, showNsfw: false },
    { role: Role.MODERATOR, showNsfw: true },
  ])(
    'uses the visible cast-vote predicate for the list and search-independent count ($role, NSFW:$showNsfw)',
    async (viewer) => {
      preparePublicProfile()
      database.vote.count.mockResolvedValue(0)
      const result = await caller(viewer).getUserById({ userId: targetId, votesSearch: 'Mario' })
      const listing = {
        ...(viewer.role === Role.MODERATOR ? {} : { NOT: { status: ApprovalStatus.REJECTED } }),
        ...(viewer.showNsfw ? {} : { game: { isErotic: false } }),
      }
      expect(database.user.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          select: expect.objectContaining({
            _count: {
              select: expect.objectContaining({
                votes: { where: { userId: targetId, listing, OR: undefined } },
              }),
            },
          }),
        }),
      )
      const searchedWhere = expect.objectContaining({
        userId: targetId,
        listing,
        OR: expect.arrayContaining([
          { listing: { game: { title: { contains: 'Mario', mode: 'insensitive' } } } },
        ]),
      })
      expect(database.vote.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: searchedWhere }),
      )
      expect(database.vote.count).toHaveBeenCalledWith({ where: searchedWhere })
      expect(result.votes.pagination.total).toBe(0)
      expect(result._count.votes).toBe(1)
    },
  )

  it('allows owners to view private profiles and approved or pending reports', async () => {
    preparePublicProfile({ profilePublic: false })
    await caller({ userId: targetId }).getUserById({ userId: targetId })
    expect(database.listing.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: [ApprovalStatus.APPROVED, ApprovalStatus.PENDING] },
        }),
      }),
    )
  })

  it.each([true, false])(
    'hides cast votes while preserving received report feedback (anonymous: %s)',
    async (anonymous) => {
      preparePublicProfile({ showVotingActivity: false })
      database.vote.groupBy.mockResolvedValue([{ value: true, _count: { _all: 2 } }])
      database.pcListingVote.groupBy.mockResolvedValue([{ value: false, _count: { _all: 1 } }])
      const result = await caller({ anonymous }).getUserById({ userId: targetId })
      expect(result.votes.items).toEqual([])
      expect(result.voteSummary).toEqual({ total: 3, upvotes: 2, downvotes: 1 })
      expect(result._count.votes).toBe(0)
      expect(database.vote.findMany).not.toHaveBeenCalled()
      expect(database.vote.groupBy).toHaveBeenCalledWith({
        by: ['value'],
        where: { listing: { authorId: targetId } },
        _count: { _all: true },
      })
      expect(database.pcListingVote.groupBy).toHaveBeenCalledWith({
        by: ['value'],
        where: { pcListing: { authorId: targetId } },
        _count: { _all: true },
      })
    },
  )

  it.each([
    { userId: targetId, role: Role.USER },
    { userId, role: Role.MODERATOR },
  ])('retains voting summaries for an authorized viewer ($role)', async (viewer) => {
    preparePublicProfile({ showVotingActivity: false })
    database.vote.groupBy.mockResolvedValue([{ value: true, _count: { _all: 2 } }])
    database.pcListingVote.groupBy.mockResolvedValue([{ value: false, _count: { _all: 1 } }])
    const result = await caller(viewer).getUserById({ userId: targetId })
    expect(result.voteSummary).toEqual({ total: 3, upvotes: 2, downvotes: 1 })
    expect(result._count.votes).toBe(1)
    expect(database.vote.findMany).toHaveBeenCalled()
  })

  it('validates handheld and PC profile DTOs through the actual router', async () => {
    preparePublicProfile()
    database.listing.findMany.mockResolvedValue([{ ...report, device }])
    database.pcListing.findMany.mockResolvedValue([
      {
        ...report,
        cpu: { modelName: 'Ryzen 7', brand: { name: 'AMD' } },
        gpu: null,
        memorySize: 32,
        os: PcOs.LINUX,
        osVersion: '6.12',
      },
    ])
    database.vote.findMany.mockResolvedValue([
      { id: targetId, createdAt, value: true, listing: { ...report, device } },
    ])
    const result = await caller().getUserById({ userId: targetId })
    expect(result.listings.items[0]?.game.title).toBe('Mario Kart World')
    expect(result.pcListings.items[0]?.gpu).toBeNull()
    expect(result.votes.items[0]?.report).toMatchObject({
      reportType: 'handheld',
      device: { modelName: 'Odin 2' },
    })
    expect(result).not.toHaveProperty('email')
  })

  it('lists Handheld and PC Report votes together, newest first', async () => {
    preparePublicProfile()
    const at = (day: number) => new Date(`2026-12-0${day}T10:00:00Z`)
    const handheldVote = (day: number) => ({
      id: `0000000${day}-0000-4000-a000-000000000000`,
      createdAt: at(day),
      value: true,
      listing: { ...report, device },
    })
    const pcVote = (day: number) => ({
      id: `0000000${day}-0000-4000-a000-000000000000`,
      createdAt: at(day),
      value: false,
      pcListing: { ...report, cpu: { modelName: 'Ryzen 7', brand: { name: 'AMD' } }, gpu: null },
    })
    database.vote.findMany.mockResolvedValue([handheldVote(5), handheldVote(1)])
    database.pcListingVote.findMany.mockResolvedValue([pcVote(4), pcVote(3)])
    database.vote.count.mockResolvedValue(2)
    database.pcListingVote.count.mockResolvedValue(2)

    const result = await caller().getUserById({ userId: targetId, votesPage: 2, votesLimit: 2 })

    expect(result.votes.items.map((vote) => [vote.report.reportType, vote.createdAt])).toEqual([
      ['pc', at(3)],
      ['handheld', at(1)],
    ])
    expect(result.votes.pagination).toMatchObject({ total: 4, page: 2, pages: 2 })
    expect(database.pcListingVote.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ userId: targetId }), take: 4 }),
    )
  })

  it('counts PC Report votes in the profile vote total', async () => {
    database.user.findUnique
      .mockResolvedValueOnce(accessRecord({}))
      .mockResolvedValueOnce({ ...profile, _count: { ...profile._count, pcListingVotes: 2 } })
    const result = await caller().getUserById({ userId: targetId })
    expect(database.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          _count: {
            select: expect.objectContaining({
              pcListingVotes: { where: expect.objectContaining({ userId: targetId }) },
            }),
          },
        }),
      }),
    )
    expect(result._count.votes).toBe(3)
  })

  it('rejects banned profiles before reading public or private content', async () => {
    database.user.findUnique.mockResolvedValueOnce(accessRecord({}, true))
    await expect(caller().getUserById({ userId: targetId })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    expect(database.user.findUnique).toHaveBeenCalledTimes(1)
    expect(database.listing.findMany).not.toHaveBeenCalled()
  })

  it('keeps the contributor summary available when no contributors are returned', async () => {
    await expect(caller({ anonymous: true }).topContributorsSummary({ limit: 3 })).resolves.toEqual(
      { allTime: [], thisMonth: [], thisWeek: [] },
    )
    expect(database.$queryRawTyped).toHaveBeenCalledTimes(3)
  })
})

// A transaction client separate from the root client, so a write made outside the transaction
// does not reach these spies.
function roleChangeTransaction() {
  const tx = {
    user: { update: vi.fn().mockResolvedValue({ id: targetId }) },
    notificationEvent: { create: vi.fn().mockResolvedValue({ id: 'event-1' }) },
  }
  database.$transaction.mockImplementationOnce((operation: (client: typeof tx) => unknown) =>
    operation(tx),
  )
  return tx
}

// The second transaction of a role update: it locks the row, reads the stored role and syncs Clerk.
function lockedRoleTransaction(role: Role) {
  const lock = {
    open: false,
    tx: { $queryRawTyped: vi.fn().mockResolvedValue([{ role, clerkId: targetClerkId }]) },
  }
  database.$transaction.mockImplementationOnce(
    async (operation: (client: typeof lock.tx) => unknown) => {
      lock.open = true
      try {
        return await operation(lock.tx)
      } finally {
        lock.open = false
      }
    },
  )
  return lock
}

describe('user administration and edits', () => {
  it('validates admin list, search, and statistics responses', async () => {
    const admin = caller({ permissions: [PERMISSIONS.VIEW_USER_BANS, PERMISSIONS.VIEW_STATISTICS] })
    database.user.findMany.mockResolvedValue([
      {
        ...profile,
        email: 'contributor@example.com',
        _count: { ...profile._count, comments: 2, pcListingComments: 3 },
      },
    ])
    const list = await admin.get({
      page: 2,
      limit: 10,
      search: 'Contributor',
      sortField: 'name',
      sortDirection: 'asc',
    })
    expect(list.users[0]?.name).toBe('Contributor')
    expect(list.users[0]).not.toHaveProperty('bio')
    expect(list.users[0]?._count).toMatchObject({ listings: 2, comments: 5 })
    expect(database.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        orderBy: expect.arrayContaining([{ name: 'asc' }]),
      }),
    )
    const search = await admin.searchUsers({ minRole: Role.MODERATOR })
    expect(search[0]?.id).toBe(targetId)
    expect(database.user.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          role: { in: [Role.MODERATOR, Role.ADMIN, Role.SUPER_ADMIN] },
        }),
      }),
    )
    await expect(admin.stats()).resolves.toMatchObject({
      total: 6,
      bannedUsers: 1,
      byRole: { author: 1, superAdmin: 1 },
    })
  })

  it('rejects conflicting emails or usernames before writing or calling Clerk', async () => {
    database.user.findUnique
      .mockResolvedValueOnce({ id: userId, email: 'old@example.com', clerkId: 'user_clerk' })
      .mockResolvedValueOnce({ id: targetId })
    await expect(caller().update({ email: 'existing@example.com' })).rejects.toMatchObject({
      code: 'CONFLICT',
    })
    database.user.findUnique.mockResolvedValue({
      id: userId,
      email: 'owner@example.com',
      clerkId: 'user_clerk',
    })
    database.user.findFirst.mockResolvedValue({ id: targetId })
    await expect(caller().update({ name: 'Existing' })).rejects.toMatchObject({ code: 'CONFLICT' })
    expect(database.user.update).not.toHaveBeenCalled()
    expect(effects.updateClerk).not.toHaveBeenCalled()
  })

  it('translates a profile disappearing during a write into a not-found response', async () => {
    database.user.findUnique.mockResolvedValue({
      id: userId,
      email: 'owner@example.com',
      clerkId: 'user_clerk',
    })
    database.user.update.mockRejectedValue(Object.assign(new Error('Not found'), { code: 'P2025' }))
    await expect(caller().update({ bio: '' })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(effects.invalidate).not.toHaveBeenCalled()
  })

  it('keeps the committed role change when Clerk synchronization fails', async () => {
    database.user.findUnique.mockResolvedValue({ id: targetId, role: Role.USER })
    const tx = roleChangeTransaction()
    lockedRoleTransaction(Role.AUTHOR)
    effects.syncRole.mockRejectedValue(new Error('Role synchronization failed'))
    await expect(
      caller({ permissions: [PERMISSIONS.CHANGE_USER_ROLES] }).updateRole({
        userId: targetId,
        role: Role.AUTHOR,
      }),
    ).rejects.toThrow('Role synchronization failed')
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: targetId, role: Role.USER },
      data: { role: Role.AUTHOR },
    })
    expect(tx.notificationEvent.create).toHaveBeenCalledOnce()
    expect(effects.invalidate).not.toHaveBeenCalled()
  })

  it('returns a success receipt for authorized deletion of another user', async () => {
    await expect(
      caller({ permissions: [PERMISSIONS.MANAGE_USERS] }).delete({ userId: targetId }),
    ).resolves.toEqual({ success: true })
    expect(deleteAccount).toHaveBeenCalledExactlyOnceWith(targetId)
    expect(database.user.delete).not.toHaveBeenCalled()
  })

  it('does not return a deletion success receipt when account cleanup fails', async () => {
    deleteAccount.mockRejectedValueOnce(new Error('Identity provider unavailable'))
    await expect(
      caller({ permissions: [PERMISSIONS.MANAGE_USERS] }).delete({ userId: targetId }),
    ).rejects.toThrow('Identity provider unavailable')
    expect(database.user.delete).not.toHaveBeenCalled()
  })

  it('enforces permissions again when a service is called without its transport', async () => {
    const service = new UserService(
      new UserRepository(prisma),
      deleteAccount,
      new UserBlockRepository(prisma),
      new VerifiedDeveloperRepository(prisma),
    )
    expect(() => service.statistics({ type: 'anonymous' })).toThrow()
    expect(() =>
      service.search(
        { type: 'user', userId, role: Role.ADMIN, permissions: [], showNsfw: false },
        { limit: 20 },
      ),
    ).toThrow()
    await expect(service.delete({ type: 'anonymous' }, targetId)).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    })
    await expect(
      service.delete(
        { type: 'user', userId, role: Role.ADMIN, permissions: [], showNsfw: false },
        targetId,
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(database.user.count).not.toHaveBeenCalled()
    expect(database.user.findMany).not.toHaveBeenCalled()
    expect(deleteAccount).not.toHaveBeenCalled()
  })

  it('blocks unauthorized admin routes before querying users', async () => {
    await expect(caller().get()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(caller().delete({ userId: targetId })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(database.user.findMany).not.toHaveBeenCalled()
    expect(database.user.delete).not.toHaveBeenCalled()
    expect(deleteAccount).not.toHaveBeenCalled()
  })

  it('prevents self-deletion and self-demotion', async () => {
    const admin = caller({
      role: Role.ADMIN,
      permissions: [PERMISSIONS.MANAGE_USERS, PERMISSIONS.CHANGE_USER_ROLES],
    })
    await expect(admin.delete({ userId })).rejects.toThrow('cannot delete your own')
    database.user.findUnique.mockResolvedValue({ id: userId, role: Role.ADMIN })
    await expect(admin.updateRole({ userId, role: Role.USER })).rejects.toThrow(
      'cannot demote yourself',
    )
    expect(database.user.update).not.toHaveBeenCalled()
    expect(effects.syncRole).not.toHaveBeenCalled()
    expect(database.user.delete).not.toHaveBeenCalled()
    expect(deleteAccount).not.toHaveBeenCalled()
  })

  it.each([Role.USER, Role.SUPER_ADMIN])(
    'requires the dedicated capability to modify or assign super admin (%s)',
    async (role) => {
      database.user.findUnique.mockResolvedValue({ id: targetId, role })
      await expect(
        caller({ permissions: [PERMISSIONS.CHANGE_USER_ROLES] }).updateRole({
          userId: targetId,
          role: Role.SUPER_ADMIN,
        }),
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
      expect(database.user.update).not.toHaveBeenCalled()
      expect(effects.syncRole).not.toHaveBeenCalled()
    },
  )

  it('records an allowed role change with its event, syncs Clerk and returns a receipt', async () => {
    database.user.findUnique.mockResolvedValue({ id: targetId, role: Role.USER })
    const tx = roleChangeTransaction()
    const lock = lockedRoleTransaction(Role.AUTHOR)
    effects.syncRole.mockImplementation(async () => expect(lock.open).toBe(true))
    const result = await caller({ permissions: [PERMISSIONS.CHANGE_USER_ROLES] }).updateRole({
      userId: targetId,
      role: Role.AUTHOR,
    })
    expect(result).toEqual({ success: true })
    expect(database.$transaction).toHaveBeenCalledTimes(2)
    expect(database.$transaction).toHaveBeenLastCalledWith(expect.any(Function), {
      timeout: 15_000,
    })
    expect(lock.tx.$queryRawTyped).toHaveBeenCalledOnce()
    expect(lock.tx.$queryRawTyped.mock.calls[0]?.[0]).toMatchObject({
      sql: lockUserRole(targetId).sql,
      values: [targetId],
    })
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: targetId, role: Role.USER },
      data: { role: Role.AUTHOR },
    })
    expect(database.user.update).not.toHaveBeenCalled()
    expect(database.notificationEvent.create).not.toHaveBeenCalled()
    expect(tx.notificationEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: NotificationEventType.USER_ROLE_CHANGED,
        actorId: userId,
        subjectType: NotificationSubjectType.USER,
        subjectId: targetId,
        params: { oldRole: Role.USER, newRole: Role.AUTHOR },
      }),
      select: { id: true },
    })
    expect(effects.syncRole).toHaveBeenCalledWith(targetClerkId, Role.AUTHOR)
    expect(effects.invalidate).toHaveBeenCalledWith(targetId)
    expect(database.user.findUnique).toHaveBeenCalledTimes(1)
  })

  it('reports a role changed by someone else since it was read, without an event or Clerk sync', async () => {
    database.user.findUnique.mockResolvedValue({ id: targetId, role: Role.USER })
    const tx = roleChangeTransaction()
    tx.user.update.mockRejectedValue(Object.assign(new Error('Not found'), { code: 'P2025' }))
    await expect(
      caller({ permissions: [PERMISSIONS.CHANGE_USER_ROLES] }).updateRole({
        userId: targetId,
        role: Role.AUTHOR,
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
    expect(tx.notificationEvent.create).not.toHaveBeenCalled()
    expect(effects.syncRole).not.toHaveBeenCalled()
    expect(effects.invalidate).not.toHaveBeenCalled()
  })

  it('resyncs Clerk under the row lock without writing or an event when the role is already saved', async () => {
    database.user.findUnique.mockResolvedValue({ id: targetId, role: Role.AUTHOR })
    const lock = lockedRoleTransaction(Role.AUTHOR)
    effects.syncRole.mockImplementation(async () => expect(lock.open).toBe(true))
    const result = await caller({ permissions: [PERMISSIONS.CHANGE_USER_ROLES] }).updateRole({
      userId: targetId,
      role: Role.AUTHOR,
    })
    expect(result).toEqual({ success: true })
    expect(database.$transaction).toHaveBeenCalledOnce()
    expect(database.user.update).not.toHaveBeenCalled()
    expect(database.notificationEvent.create).not.toHaveBeenCalled()
    expect(effects.syncRole).toHaveBeenCalledExactlyOnceWith(targetClerkId, Role.AUTHOR)
    expect(effects.invalidate).not.toHaveBeenCalled()
  })

  it('syncs Clerk to the stored role and reports a conflict when it changed during a resync', async () => {
    database.user.findUnique.mockResolvedValue({ id: targetId, role: Role.AUTHOR })
    lockedRoleTransaction(Role.MODERATOR)
    await expect(
      caller({ permissions: [PERMISSIONS.CHANGE_USER_ROLES] }).updateRole({
        userId: targetId,
        role: Role.AUTHOR,
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
    expect(effects.syncRole).toHaveBeenCalledExactlyOnceWith(targetClerkId, Role.MODERATOR)
    expect(database.user.update).not.toHaveBeenCalled()
  })

  it('syncs Clerk to a newer stored role when another change lands after its own', async () => {
    database.user.findUnique.mockResolvedValue({ id: targetId, role: Role.USER })
    const tx = roleChangeTransaction()
    lockedRoleTransaction(Role.MODERATOR)
    await expect(
      caller({ permissions: [PERMISSIONS.CHANGE_USER_ROLES] }).updateRole({
        userId: targetId,
        role: Role.AUTHOR,
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
    expect(tx.user.update).toHaveBeenCalledOnce()
    expect(effects.syncRole).toHaveBeenCalledExactlyOnceWith(targetClerkId, Role.MODERATOR)
    expect(effects.invalidate).toHaveBeenCalledWith(targetId)
  })

  it('reports a user deleted before Clerk could be synced', async () => {
    database.user.findUnique.mockResolvedValue({ id: targetId, role: Role.AUTHOR })
    const lock = lockedRoleTransaction(Role.AUTHOR)
    lock.tx.$queryRawTyped.mockResolvedValue([])
    await expect(
      caller({ permissions: [PERMISSIONS.CHANGE_USER_ROLES] }).updateRole({
        userId: targetId,
        role: Role.AUTHOR,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(effects.syncRole).not.toHaveBeenCalled()
  })

  it('returns only the canonical persisted name and bio after a profile write', async () => {
    database.user.findUnique.mockResolvedValue({
      id: userId,
      email: 'owner@example.com',
      clerkId: null,
    })
    database.user.findFirst.mockResolvedValue(null)
    database.user.update.mockResolvedValue({ name: 'Saved name', bio: 'Persisted bio' })
    await expect(
      caller().update({ name: '  Saved name  ', bio: '<b>Submitted bio</b>' }),
    ).resolves.toEqual({
      success: true,
      profile: { name: 'Saved name', bio: 'Persisted bio' },
    })
    expect(database.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: userId },
        data: expect.objectContaining({ name: 'Saved name' }),
        select: { name: true, bio: true },
      }),
    )
  })

  it('writes profile changes only to the current user and clears the bio', async () => {
    database.user.findUnique.mockResolvedValue({
      id: userId,
      email: 'owner@example.com',
      clerkId: 'user_clerk',
    })
    database.user.findFirst.mockResolvedValue(null)
    database.user.update.mockResolvedValue({ name: 'New Name', bio: null })
    const input = { name: 'New Name', bio: '', userId: targetId }
    await expect(caller().update(input)).resolves.toEqual({
      success: true,
      profile: { name: 'New Name', bio: null },
    })
    expect(database.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: userId },
        data: expect.objectContaining({ name: 'New Name', bio: null }),
      }),
    )
    expect(effects.updateClerk).toHaveBeenCalledWith('user_clerk', { username: 'New Name' })
  })

  it('keeps profile writes available if Clerk username synchronization fails', async () => {
    database.user.findUnique.mockResolvedValue({
      id: userId,
      email: 'owner@example.com',
      clerkId: 'user_clerk',
    })
    database.user.findFirst.mockResolvedValue(null)
    database.user.update.mockResolvedValue({ name: 'New Name', bio: null })
    effects.updateClerk.mockRejectedValue(new Error('Clerk unavailable'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await expect(caller().update({ name: 'New Name' })).resolves.toEqual({
      success: true,
      profile: { name: 'New Name', bio: null },
    })
    expect(database.user.update).toHaveBeenCalledTimes(1)
    log.mockRestore()
  })

  it('checks verified-developer membership for the authenticated user', async () => {
    database.verifiedDeveloper.findUnique.mockResolvedValue({ id: targetId })
    await expect(caller().isVerifiedDeveloper({ emulatorId: targetId })).resolves.toBe(true)
    expect(database.verifiedDeveloper.findUnique).toHaveBeenCalledWith({
      where: { userId_emulatorId: { userId, emulatorId: targetId } },
      select: { id: true },
    })
  })
})
