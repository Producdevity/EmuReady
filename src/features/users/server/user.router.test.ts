import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { PERMISSIONS } from '@/utils/permission-system'
import { NotificationEventType, NotificationSubjectType, Role, TailwindColor } from '@orm'
import { lockUserRole } from '@orm/sql'
import { UserRepository } from './user.repository'
import { createUsersRouter } from './user.router'
import { UserService } from './user.service'

const deleteAccount = vi.fn<ConstructorParameters<typeof UserService>[1]>()
const followCounts = vi.fn<ConstructorParameters<typeof UserService>[4]>()
const usersRouter = createUsersRouter(
  (client) =>
    new UserService(
      new UserRepository(client),
      deleteAccount,
      new UserBlockRepository(client),
      new VerifiedDeveloperRepository(client),
      followCounts,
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
  verifiedDeveloper: { findUnique: vi.fn() },
  notificationEvent: { create: vi.fn() },
  $queryRawTyped: vi.fn(),
  $connect: vi.fn(),
  $transaction: vi.fn(),
}))
const effects = vi.hoisted(() => ({
  invalidate: vi.fn(),
  syncRole: vi.fn(),
}))
vi.mock('@/server/db', () => ({ prisma: database }))
vi.mock('@/server/cache/invalidation', () => ({ invalidateUser: effects.invalidate }))
vi.mock('@/server/utils/roleSync', () => ({ publishRoleToClerk: effects.syncRole }))
vi.mock('@clerk/nextjs/server', () => ({ auth: vi.fn() }))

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

beforeEach(() => {
  vi.resetAllMocks()
  database.$transaction.mockImplementation((operation: (tx: typeof database) => unknown) =>
    operation(database),
  )
  database.notificationEvent.create.mockResolvedValue({ id: 'event-1' })
  deleteAccount.mockResolvedValue(undefined)
  database.user.findMany.mockResolvedValue([])
  database.user.count.mockResolvedValue(1)
  database.$queryRawTyped.mockResolvedValue([])
})

describe('session', () => {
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
        userBans: [{ id: '00000000-0000-4000-a000-000000000099' }],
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
    expect(list.users[0]?.isBanned).toBe(true)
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

  it('rejects a display name another user has before writing', async () => {
    database.user.findUnique.mockResolvedValue({ name: 'Before' })
    database.user.findFirst.mockResolvedValue({ id: targetId })
    await expect(caller().update({ name: 'Existing' })).rejects.toMatchObject({ code: 'CONFLICT' })
    expect(database.user.update).not.toHaveBeenCalled()
  })

  it.each([
    '',
    'a',
    'x'.repeat(51),
    'line\nbreak',
    '<b>name</b>',
    'zero\u200bwidth',
    '\ufe0f\ufe0f',
    '...',
  ])('rejects the display name %j', async (name) => {
    database.user.findUnique.mockResolvedValue({ name: 'Before' })
    await expect(caller().update({ name })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    expect(database.user.update).not.toHaveBeenCalled()
  })

  it.each([null, ' A ', 'x'.repeat(76)])(
    'saves a bio next to the unchanged name %j',
    async (name) => {
      database.user.findUnique.mockResolvedValue({ name })
      database.user.update.mockResolvedValue({ name, bio: 'New bio' })
      await caller().update({ name: name ?? '', bio: 'New bio' })
      expect(database.user.update.mock.calls[0]?.[0].data).toEqual({ bio: 'New bio' })
    },
  )

  it('translates a profile disappearing during a write into a not-found response', async () => {
    database.user.findUnique.mockResolvedValue({ name: 'Before' })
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
    database.user.findUnique.mockResolvedValue({ id: targetId, role: Role.USER })
    await expect(
      caller({ permissions: [PERMISSIONS.MANAGE_USERS] }).delete({ userId: targetId }),
    ).resolves.toEqual({ success: true })
    expect(deleteAccount).toHaveBeenCalledExactlyOnceWith(targetId)
    expect(database.user.delete).not.toHaveBeenCalled()
  })

  it('does not return a deletion success receipt when account cleanup fails', async () => {
    database.user.findUnique.mockResolvedValue({ id: targetId, role: Role.USER })
    deleteAccount.mockRejectedValueOnce(new Error('Identity provider unavailable'))
    await expect(
      caller({ permissions: [PERMISSIONS.MANAGE_USERS] }).delete({ userId: targetId }),
    ).rejects.toThrow('Identity provider unavailable')
    expect(database.user.delete).not.toHaveBeenCalled()
  })

  it('deletes a super admin only with the permission to modify super admins', async () => {
    database.user.findUnique.mockResolvedValue({ id: targetId, role: Role.SUPER_ADMIN })
    const admin = caller({ role: Role.ADMIN, permissions: [PERMISSIONS.MANAGE_USERS] })
    await expect(admin.delete({ userId: targetId })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(deleteAccount).not.toHaveBeenCalled()

    const superAdmin = caller({
      role: Role.SUPER_ADMIN,
      permissions: [PERMISSIONS.MANAGE_USERS, PERMISSIONS.MODIFY_SUPER_ADMIN_USERS],
    })
    await expect(superAdmin.delete({ userId: targetId })).resolves.toEqual({ success: true })
    expect(deleteAccount).toHaveBeenCalledExactlyOnceWith(targetId)
  })

  it('reports an unknown user instead of a successful deletion', async () => {
    database.user.findUnique.mockResolvedValue(null)
    await expect(
      caller({ permissions: [PERMISSIONS.MANAGE_USERS] }).delete({ userId: targetId }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(deleteAccount).not.toHaveBeenCalled()
  })

  it('enforces permissions again when a service is called without its transport', async () => {
    const service = new UserService(
      new UserRepository(prisma),
      deleteAccount,
      new UserBlockRepository(prisma),
      new VerifiedDeveloperRepository(prisma),
      followCounts,
    )
    expect(() => service.statistics({ type: 'anonymous' })).toThrow()
    expect(() =>
      service.search(
        { type: 'user', userId, role: Role.ADMIN, permissions: [], showNsfw: false },
        { limit: 20 },
      ),
    ).toThrow()
    await expect(service.delete({ type: 'anonymous' }, targetId)).rejects.toMatchObject({
      kind: 'UNAUTHORIZED',
    })
    await expect(
      service.delete(
        { type: 'user', userId, role: Role.ADMIN, permissions: [], showNsfw: false },
        targetId,
      ),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' })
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
    database.user.findUnique.mockResolvedValue({ name: 'Before' })
    database.user.findFirst.mockResolvedValue(null)
    database.user.update.mockResolvedValue({
      id: userId,
      name: 'Saved name',
      bio: 'Persisted bio',
      createdAt,
    })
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
        select: { id: true, name: true, bio: true, createdAt: true },
      }),
    )
  })

  it('writes profile changes only to the current user and clears the bio', async () => {
    database.user.findUnique.mockResolvedValue({ name: 'Before' })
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
