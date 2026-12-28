import { beforeEach, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import {
  NotificationEventType,
  NotificationSubjectType,
  ReportStatus,
  Role,
  UserFlagReason,
} from '@orm'
import { createUserFlagService } from './user-flag.service'

const tx = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  userBlock: { findMany: vi.fn() },
  userFlag: { findFirst: vi.fn(), create: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  notificationEvent: { create: vi.fn() },
}))
const transaction = vi.hoisted(() => vi.fn())
vi.mock('@/server/db', () => ({
  prisma: { $connect: vi.fn(), $transaction: transaction, userFlag: tx.userFlag },
}))

const target = '00000000-0000-4000-8000-000000000001'
const reporter = { id: '00000000-0000-4000-8000-000000000002', role: Role.USER }
const input = { userId: target, reason: UserFlagReason.SPAM }
const service = createUserFlagService(prisma)
const profile = { id: target, userBans: [], settings: null }

beforeEach(() => {
  vi.resetAllMocks()
  transaction.mockImplementation((operation: (client: typeof tx) => unknown) => operation(tx))
  tx.user.findUnique.mockResolvedValue(profile)
  tx.userBlock.findMany.mockResolvedValue([])
  tx.userFlag.findFirst.mockResolvedValue(null)
  tx.userFlag.create.mockResolvedValue({ id: 'flag' })
  tx.notificationEvent.create.mockResolvedValue({ id: 'event' })
})

it('creates the flag and staff event in the same transaction without private text', async () => {
  await expect(service.create({ ...input, description: '  details  ' }, reporter)).resolves.toEqual(
    { id: 'flag' },
  )
  expect(transaction).toHaveBeenCalledOnce()
  expect(tx.userFlag.create).toHaveBeenCalledWith({
    data: { ...input, reportedById: reporter.id, description: 'details' },
    select: { id: true },
  })
  expect(tx.notificationEvent.create).toHaveBeenCalledExactlyOnceWith({
    data: {
      type: NotificationEventType.ABUSE_REPORT_CREATED,
      actorId: reporter.id,
      subjectType: NotificationSubjectType.USER,
      subjectId: target,
      params: { abuseReportId: 'flag' },
    },
    select: { id: true },
  })
})

it.each([
  { ...input, userId: reporter.id },
  { ...input, reason: UserFlagReason.OTHER },
  { ...input, reason: UserFlagReason.OTHER, description: '   ' },
  { ...input, description: 'x'.repeat(1001) },
])('refuses invalid flags before writing', async (request) => {
  await expect(service.create(request, reporter)).rejects.toMatchObject({ kind: 'BAD_REQUEST' })
  expect(transaction).not.toHaveBeenCalled()
})

it.each([
  null,
  { ...profile, settings: { profilePublic: false } },
  { ...profile, userBans: [{ id: 'ban' }] },
])('does not disclose missing, private or banned profiles', async (user) => {
  tx.user.findUnique.mockResolvedValue(user)
  await expect(service.create(input, reporter)).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  expect(tx.userFlag.create).not.toHaveBeenCalled()
})

it.each([
  [target, reporter.id],
  [reporter.id, target],
])('respects a block by either user', async (blockerId, blockedId) => {
  tx.userBlock.findMany.mockResolvedValue([{ blockerId, blockedId }])
  await expect(service.create(input, reporter)).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  expect(tx.userFlag.create).not.toHaveBeenCalled()
})

it('checks only open flags for this pair', async () => {
  tx.userFlag.findFirst.mockResolvedValue({ id: 'open' })
  await expect(service.create(input, reporter)).rejects.toMatchObject({ kind: 'CONFLICT' })
  expect(tx.userFlag.findFirst).toHaveBeenCalledWith({
    where: {
      userId: target,
      reportedById: reporter.id,
      status: { in: [ReportStatus.PENDING, ReportStatus.UNDER_REVIEW] },
    },
    select: { id: true },
  })
  expect(tx.userFlag.create).not.toHaveBeenCalled()
})

it('maps a concurrent duplicate to a conflict without recording another event', async () => {
  tx.userFlag.create.mockRejectedValue(
    Object.assign(new Error(), { code: PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION }),
  )
  await expect(service.create(input, reporter)).rejects.toMatchObject({ kind: 'CONFLICT' })
  expect(tx.notificationEvent.create).not.toHaveBeenCalled()
})

it.each([ReportStatus.RESOLVED, ReportStatus.DISMISSED])(
  'does not reopen a %s flag',
  async (status) => {
    tx.userFlag.findUnique.mockResolvedValue({ id: 'flag', status })
    await expect(
      service.changeStatus({ id: 'flag', status: ReportStatus.PENDING }, 'mod'),
    ).rejects.toMatchObject({ kind: 'CONFLICT' })
    expect(tx.userFlag.update).not.toHaveBeenCalled()
  },
)

it('rejects a stale review when another moderator closes the flag first', async () => {
  tx.userFlag.findUnique.mockResolvedValue({ id: 'flag', status: ReportStatus.UNDER_REVIEW })
  tx.userFlag.update.mockRejectedValue(
    Object.assign(new Error(), { code: PRISMA_ERROR_CODES.RECORD_NOT_FOUND }),
  )
  await expect(
    service.changeStatus({ id: 'flag', status: ReportStatus.RESOLVED }, 'mod'),
  ).rejects.toMatchObject({ kind: 'CONFLICT' })
})
