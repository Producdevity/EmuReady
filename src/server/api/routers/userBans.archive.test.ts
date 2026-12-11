import { beforeEach, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { logAudit } from '@/server/services/audit.service'
import { restoreUserVotes } from '@/server/services/vote-nullification.service'
import { PERMISSIONS } from '@/utils/permission-system'
import {
  AuditAction,
  NotificationEventType,
  NotificationSubjectType,
  type Prisma,
  Role,
} from '@orm/client'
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
  userBan: { findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn(), count: vi.fn() },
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
const activeBan = {
  id: banId,
  userId,
  user: { id: userId },
  reason: 'Spam',
  notes: null,
  expiresAt: null,
  isActive: true,
  unbannedAt: null,
  unbannedById: null,
  votesNullified: true,
}
const liftedBan = { ...activeBan, isActive: false, unbannedAt: new Date(), unbannedById: adminId }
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
  root.userBan.findUnique.mockResolvedValue(activeBan)
  models.userBan.findUnique.mockImplementation(async (input: { select?: unknown }) =>
    input.select ? { notes: null } : liftedBan,
  )
  models.userBan.updateMany.mockResolvedValue({ count: 1 })
  models.userBan.count.mockResolvedValue(0)
  models.userBan.update.mockImplementation(async (input: { data: { notes: string } }) => ({
    ...liftedBan,
    notes: input.data.notes,
  }))
  models.notificationEvent.create.mockResolvedValue({ id: 'event-1' })
})

it('lifts an active ban before archiving it and records one unban event', async () => {
  const archived = await caller.delete({ id: banId })

  expect(archived).toMatchObject({ isActive: false })
  expect(models.userBan.updateMany).toHaveBeenCalledWith({
    where: { id: banId, isActive: true },
    data: expect.objectContaining({ isActive: false, unbannedById: adminId }),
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
  expect(models.userBan.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
    models.userBan.update.mock.invocationCallOrder[0] ?? 0,
  )
  expect(models.userBan.update).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id: banId },
      data: expect.objectContaining({
        isActive: false,
        unbannedBy: undefined,
        notes: expect.stringContaining(`Archived by ${adminId}`),
      }),
    }),
  )
  expect(logAudit).toHaveBeenCalledWith(
    prisma,
    expect.objectContaining({ action: AuditAction.ARCHIVE }),
  )
})

it('keeps votes nullified while another vote-nullifying ban is not lifted', async () => {
  models.userBan.count.mockResolvedValue(1)

  await caller.delete({ id: banId })

  expect(models.userBan.count).toHaveBeenCalledWith({
    where: { userId, id: { not: banId }, isActive: true, votesNullified: true },
  })
  expect(models.notificationEvent.create).toHaveBeenCalledOnce()
  expect(restoreUserVotes).not.toHaveBeenCalled()
})

it('archives an inactive ban without notifying anyone', async () => {
  root.userBan.findUnique.mockResolvedValue(liftedBan)

  await caller.delete({ id: banId })

  expect(models.userBan.updateMany).not.toHaveBeenCalled()
  expect(models.notificationEvent.create).not.toHaveBeenCalled()
  expect(restoreUserVotes).not.toHaveBeenCalled()
  expect(models.userBan.update).toHaveBeenCalledOnce()
})

it('records nothing when a concurrent lift already deactivated the ban', async () => {
  models.userBan.updateMany.mockResolvedValue({ count: 0 })

  await caller.delete({ id: banId })

  expect(models.notificationEvent.create).not.toHaveBeenCalled()
  expect(restoreUserVotes).not.toHaveBeenCalled()
  expect(models.userBan.update).toHaveBeenCalledOnce()
})
