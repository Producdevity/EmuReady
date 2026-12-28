import { beforeEach, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { Prisma, ReportStatus, Role, UserFlagReason } from '@orm'
import { userFlagsRouter } from './user-flag.router'

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  userBlock: { findMany: vi.fn() },
  userFlag: {
    findFirst: vi.fn(),
    create: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
  notificationEvent: { create: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: db }))

const id = '00000000-0000-4000-8000-000000000001'
const userId = '00000000-0000-4000-8000-000000000002'
const actorId = '00000000-0000-4000-8000-000000000003'
const input = { userId, reason: UserFlagReason.IMPERSONATION }
const review = { id, status: ReportStatus.RESOLVED, reviewNotes: ' Checked ' }

function caller(permissions: string[] | null = []) {
  return userFlagsRouter.createCaller({
    prisma,
    headers: new Headers(),
    session: permissions
      ? {
          user: {
            id: actorId,
            role: Role.USER,
            permissions,
            name: null,
            email: null,
            showNsfw: false,
          },
        }
      : null,
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  db.user.findUnique.mockResolvedValue({ id: userId, userBans: [], settings: null })
  db.userBlock.findMany.mockResolvedValue([])
  db.userFlag.create.mockResolvedValue({ id, reportedById: actorId })
  db.notificationEvent.create.mockResolvedValue({ id })
  db.userFlag.findMany.mockResolvedValue([])
  db.userFlag.count.mockResolvedValue(3)
})

it('requires a session and uses its reporter id', async () => {
  await expect(caller(null).create(input)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  await expect(caller().create({ ...input, description: 'x'.repeat(1000) })).resolves.toEqual({
    id,
  })
  expect(db.userFlag.create).toHaveBeenCalledWith(
    expect.objectContaining({ data: expect.objectContaining({ reportedById: actorId }) }),
  )
})

it('refuses moderation without the report flag permissions', async () => {
  await expect(caller().get()).rejects.toMatchObject({ code: 'FORBIDDEN' })
  await expect(caller().countOpen()).rejects.toMatchObject({ code: 'FORBIDDEN' })
  await expect(caller([PERMISSIONS.VIEW_USER_BANS]).updateStatus(review)).rejects.toMatchObject({
    code: 'FORBIDDEN',
  })
  expect(db.userFlag.findMany).not.toHaveBeenCalled()
  expect(db.userFlag.update).not.toHaveBeenCalled()
})

it('paginates newest first and searches both names', async () => {
  const page = await caller([PERMISSIONS.VIEW_USER_BANS]).get({
    status: ReportStatus.PENDING,
    search: ' Ada_ ',
    page: 2,
    limit: 2,
  })
  const name = { contains: 'Ada\\_', mode: Prisma.QueryMode.insensitive }
  expect(db.userFlag.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      skip: 2,
      take: 2,
      orderBy: [{ createdAt: Prisma.SortOrder.desc }, { id: Prisma.SortOrder.desc }],
      where: { status: ReportStatus.PENDING, OR: [{ user: { name } }, { reportedBy: { name } }] },
    }),
  )
  expect(page.pagination).toMatchObject({ page: 2, pages: 2, total: 3 })
})

it('counts pending and under-review flags with statistics permission', async () => {
  await expect(caller([PERMISSIONS.VIEW_STATISTICS]).countOpen()).resolves.toBe(3)
  expect(db.userFlag.count).toHaveBeenCalledWith({
    where: { status: { in: [ReportStatus.PENDING, ReportStatus.UNDER_REVIEW] } },
  })
})

it('records the reviewer and notes only while the flag is open', async () => {
  db.userFlag.findUnique.mockResolvedValue({ id, status: ReportStatus.UNDER_REVIEW })
  db.userFlag.update.mockResolvedValue({ id, status: review.status })
  await expect(caller([PERMISSIONS.MANAGE_USER_BANS]).updateStatus(review)).resolves.toEqual({
    id,
    status: review.status,
  })
  expect(db.userFlag.update).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id, status: { in: [ReportStatus.PENDING, ReportStatus.UNDER_REVIEW] } },
      data: {
        reviewedById: actorId,
        reviewNotes: 'Checked',
        reviewedAt: expect.any(Date),
        status: review.status,
      },
    }),
  )
  expect(db.notificationEvent.create).not.toHaveBeenCalled()
})
