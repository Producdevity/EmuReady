import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  type Prisma,
  Role,
} from '@orm/client'
import { mobileAdminRouter } from './admin'

vi.unmock('@orm')
vi.unmock('@orm/client')
vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')
const root = vi.hoisted(() => ({
  $transaction: vi.fn(),
  game: { findUnique: vi.fn(), update: vi.fn() },
  notificationEvent: { create: vi.fn() },
}))
const models = vi.hoisted(() => ({
  game: { findUnique: vi.fn(), update: vi.fn() },
  user: { update: vi.fn() },
  trustActionLog: { create: vi.fn() },
  notificationEvent: { create: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: root }))
vi.mock('@/lib/analytics', () => ({
  default: {
    trust: { trustScoreChanged: vi.fn(), trustLevelChanged: vi.fn() },
    performance: { errorOccurred: vi.fn() },
  },
}))
vi.mock('@/server/utils/cache', () => ({
  gameStatsCache: { delete: vi.fn(), get: vi.fn(), set: vi.fn() },
}))
vi.mock('@/server/cache/invalidation', () => ({
  invalidateGameRelatedContent: vi.fn(),
  invalidateSitemap: vi.fn(),
  revalidateByTag: vi.fn(),
}))

const adminId = '00000000-0000-4000-a000-000000000001'
const gameId = '00000000-0000-4000-a000-000000000010'
const pendingGame = {
  id: gameId,
  title: 'Game',
  systemId: 'system-1',
  submittedBy: 'author-1',
  status: ApprovalStatus.PENDING,
}
const transaction: Prisma.TransactionClient = {
  ...prisma,
  game: { ...prisma.game, ...models.game },
  user: { ...prisma.user, ...models.user },
  trustActionLog: { ...prisma.trustActionLog, ...models.trustActionLog },
  notificationEvent: { ...prisma.notificationEvent, ...models.notificationEvent },
}
const admin = mobileAdminRouter.createCaller({
  prisma,
  headers: new Headers(),
  apiKey: null,
  viewerId: adminId,
  session: {
    user: {
      id: adminId,
      email: null,
      name: null,
      role: Role.ADMIN,
      permissions: [PERMISSIONS.APPROVE_GAMES],
      showNsfw: false,
    },
  },
})

beforeEach(() => {
  vi.clearAllMocks()
  root.$transaction
    .mockReset()
    .mockImplementation(async (operation: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
      operation(transaction),
    )
  root.game.findUnique.mockImplementation(() => {
    throw new Error('Games must be read inside the transaction')
  })
  root.game.update.mockImplementation(() => {
    throw new Error('Games must be written inside the transaction')
  })
  root.notificationEvent.create.mockImplementation(() => {
    throw new Error('Notification events must be recorded inside the transaction')
  })
  models.game.findUnique.mockResolvedValue(pendingGame)
  models.user.update.mockResolvedValue({ trustScore: 100 })
  models.trustActionLog.create.mockResolvedValue({})
  models.notificationEvent.create.mockResolvedValue({ id: 'event-1' })
})

describe('mobile admin game decisions', () => {
  it.each([
    ['approveGame', ApprovalStatus.APPROVED],
    ['rejectGame', ApprovalStatus.REJECTED],
  ] as const)(
    '%s reviews through the moderation transaction and keeps the game response',
    async (procedure, status) => {
      const reviewed = {
        ...pendingGame,
        status,
        system: { id: 'system-1', name: 'System' },
        submitter: { id: 'author-1', name: 'Author', email: 'author@example.com' },
      }
      models.game.update.mockResolvedValue(reviewed)
      const result =
        procedure === 'approveGame'
          ? await admin.approveGame({ gameId })
          : await admin.rejectGame({ gameId, notes: 'Duplicate' })
      expect(result).toEqual(reviewed)
      expect(models.game.update).toHaveBeenCalledWith({
        where: { id: gameId },
        data: expect.objectContaining({ status, approvedBy: adminId }),
        include: { system: true, submitter: { select: { id: true, name: true, email: true } } },
      })
      expect(models.notificationEvent.create).toHaveBeenCalledOnce()
      expect(models.notificationEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: NotificationEventType.GAME_SUBMISSION_REVIEWED,
          actorId: adminId,
          subjectType: NotificationSubjectType.GAME,
          subjectId: gameId,
          params: { status },
        }),
        select: { id: true },
      })
      expect(models.trustActionLog.create).toHaveBeenCalledOnce()
    },
  )

  it('refuses an already processed game without recording a notice', async () => {
    models.game.findUnique.mockResolvedValue({ ...pendingGame, status: ApprovalStatus.APPROVED })
    await expect(admin.approveGame({ gameId })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    expect(models.game.update).not.toHaveBeenCalled()
    expect(models.notificationEvent.create).not.toHaveBeenCalled()
  })

  it('refuses a missing game', async () => {
    models.game.findUnique.mockResolvedValue(null)
    await expect(admin.rejectGame({ gameId })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(models.game.update).not.toHaveBeenCalled()
  })
})
