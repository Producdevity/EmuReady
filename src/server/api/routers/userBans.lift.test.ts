import { beforeEach, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { logAudit } from '@/server/services/audit.service'
import { restoreUserVotes } from '@/server/services/vote-nullification.service'
import { PERMISSIONS } from '@/utils/permission-system'
import { NotificationEventType, NotificationSubjectType, type Prisma, Role } from '@orm/client'
import { userBansRouter } from './userBans'

vi.unmock('@orm')
vi.unmock('@orm/client')
vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')
const root = vi.hoisted(() => ({
  $transaction: vi.fn(),
  user: { findUnique: vi.fn() },
  userBan: { findUnique: vi.fn() },
}))
const models = vi.hoisted(() => ({
  userBan: { findUnique: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
  notificationEvent: { create: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: root }))
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn() } }))
vi.mock('@/server/services/audit.service', () => ({ logAudit: vi.fn(), buildDiff: vi.fn() }))
vi.mock('@/server/services/vote-nullification.service', () => ({
  nullifyUserVotes: vi.fn(),
  restoreUserVotes: vi.fn(),
}))
const adminId = '00000000-0000-4000-a000-000000000001'
const userId = '00000000-0000-4000-a000-000000000002'
const banId = '00000000-0000-4000-a000-000000000003'
const ban = {
  id: banId,
  userId,
  user: { id: userId },
  reason: 'Spam',
  notes: null,
  expiresAt: null,
  isActive: true,
  votesNullified: true,
}
const lifted = { ...ban, isActive: false }
const transaction: Prisma.TransactionClient = {
  ...prisma,
  userBan: { ...prisma.userBan, ...models.userBan },
  notificationEvent: { ...prisma.notificationEvent, ...models.notificationEvent },
}
const caller = userBansRouter.createCaller({
  prisma,
  headers: new Headers(),
  session: {
    user: {
      id: adminId,
      name: 'Admin',
      email: 'admin@example.com',
      role: Role.ADMIN,
      permissions: [PERMISSIONS.MANAGE_USER_BANS],
      showNsfw: false,
    },
  },
})

beforeEach(() => {
  vi.resetAllMocks()
  root.$transaction.mockImplementation(
    async (operation: (tx: Prisma.TransactionClient) => Promise<unknown>) => operation(transaction),
  )
  root.user.findUnique.mockResolvedValue({ role: Role.USER })
  root.userBan.findUnique.mockResolvedValue(ban)
  models.userBan.findUnique.mockImplementation(async (input: { include?: unknown }) =>
    input.include ? lifted : { notes: null },
  )
  models.userBan.updateMany.mockResolvedValue({ count: 1 })
  models.userBan.count.mockResolvedValue(0)
  models.notificationEvent.create.mockResolvedValue({ id: 'event-1' })
})

it('lifts only an active ban and records one unban event in the same transaction', async () => {
  await expect(caller.lift({ id: banId, notes: 'Reviewed' })).resolves.toEqual(lifted)
  expect(models.userBan.updateMany).toHaveBeenCalledWith({
    where: { id: banId, isActive: true },
    data: expect.objectContaining({
      isActive: false,
      unbannedById: adminId,
      notes: 'Unban notes: Reviewed',
    }),
  })
  expect(models.notificationEvent.create).toHaveBeenCalledExactlyOnceWith({
    data: {
      type: NotificationEventType.USER_UNBANNED,
      actorId: adminId,
      subjectType: NotificationSubjectType.USER,
      subjectId: userId,
      params: {},
    },
    select: { id: true },
  })
  expect(restoreUserVotes).toHaveBeenCalledOnce()
  expect(logAudit).toHaveBeenCalledOnce()
})

it('records nothing when a concurrent lift already deactivated the ban', async () => {
  models.userBan.updateMany.mockResolvedValue({ count: 0 })
  await expect(caller.lift({ id: banId })).rejects.toThrow('Ban is already inactive')
  expect(root.$transaction).toHaveBeenCalledOnce()
  expect(models.notificationEvent.create).not.toHaveBeenCalled()
  expect(restoreUserVotes).not.toHaveBeenCalled()
  expect(logAudit).not.toHaveBeenCalled()
})

it('refuses an already lifted ban before opening a transaction', async () => {
  root.userBan.findUnique.mockResolvedValue(lifted)
  await expect(caller.lift({ id: banId })).rejects.toThrow('Ban is already inactive')
  expect(root.$transaction).not.toHaveBeenCalled()
  expect(models.userBan.updateMany).not.toHaveBeenCalled()
  expect(models.notificationEvent.create).not.toHaveBeenCalled()
})
