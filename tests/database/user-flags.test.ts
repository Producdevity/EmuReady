import { afterAll, expect, it } from 'vitest'
import { AccountExportRepository } from '@/features/accounts/server/account-export.repository'
import { userFlagsRouter } from '@/features/users/flag/server/user-flag.router'
import { mobileUsersRouter } from '@/server/api/routers/mobile/users'
import { createAccountDeletionRepository } from '@/server/api/users-composition'
import { PERMISSIONS } from '@/utils/permission-system'
import {
  NotificationEventType,
  NotificationSubjectType,
  ReportStatus,
  Role,
  UserFlagReason,
} from '@orm'
import { type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('user-flags')
const db = fixtures.db
const targets: string[] = []

function context(user: User) {
  const permissions =
    user.role === Role.MODERATOR
      ? [PERMISSIONS.VIEW_USER_BANS, PERMISSIONS.MANAGE_USER_BANS, PERMISSIONS.VIEW_STATISTICS]
      : []
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user.id,
    session: {
      user: {
        id: user.id,
        role: user.role,
        email: user.email,
        name: user.name,
        permissions,
        showNsfw: false,
      },
    },
  }
}

async function setup() {
  const target = await fixtures.createUser()
  targets.push(target.id)
  const reporter = await fixtures.createUser()
  const moderator = await fixtures.createUser({ role: Role.MODERATOR })
  const web = userFlagsRouter.createCaller(context(reporter))
  const mobile = mobileUsersRouter.createCaller(context(reporter))
  const queue = userFlagsRouter.createCaller(context(moderator))
  const input = { userId: target.id, reason: UserFlagReason.SPAM }
  return { target, reporter, moderator, web, mobile, queue, input }
}

afterAll(async () => {
  await db.notificationEvent.deleteMany({ where: { subjectId: { in: targets } } })
  await fixtures.cleanup()
})

it.each([ReportStatus.RESOLVED, ReportStatus.DISMISSED])(
  'allows a new flag after %s without changing trust',
  async (status) => {
    const { target, reporter, moderator, web, mobile, queue, input } = await setup()
    const { id } = await web.create(input)
    await queue.updateStatus({ id, status: ReportStatus.UNDER_REVIEW })
    await expect(mobile.flag(input)).rejects.toMatchObject({ code: 'CONFLICT' })
    await expect(
      db.userFlag.create({ data: { ...input, reportedById: reporter.id } }),
    ).rejects.toMatchObject({ code: 'P2002' })
    await queue.updateStatus({ id, status, reviewNotes: 'Reviewed' })
    const next = await mobile.flag(input)
    expect(next.id).not.toBe(id)
    const page = await queue.get({
      search: target.name?.toUpperCase(),
      status: ReportStatus.PENDING,
    })
    expect(page.flags).toMatchObject([
      { id: next.id, user: { id: target.id }, reportedBy: { id: reporter.id } },
    ])
    expect(await db.userFlag.findUnique({ where: { id } })).toMatchObject({
      status,
      reviewNotes: 'Reviewed',
      reviewedById: moderator.id,
      reviewedAt: expect.any(Date),
    })
    for (const user of [target, reporter, moderator]) {
      expect(await db.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
        trustScore: user.trustScore,
      })
      expect(await db.trustActionLog.count({ where: { userId: user.id } })).toBe(0)
    }
  },
)

it('accepts one simultaneous web and mobile submission and emits one staff event', async () => {
  const { web, mobile, input, reporter } = await setup()
  const results = await Promise.allSettled([web.create(input), mobile.flag(input)])
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
  expect(results).toContainEqual({
    status: 'rejected',
    reason: expect.objectContaining({ code: 'CONFLICT' }),
  })
  expect(await db.userFlag.count({ where: { userId: input.userId } })).toBe(1)
  expect(await db.notificationEvent.findMany({ where: { subjectId: input.userId } })).toMatchObject(
    [
      {
        actorId: reporter.id,
        type: NotificationEventType.ABUSE_REPORT_CREATED,
        subjectType: NotificationSubjectType.USER,
      },
    ],
  )
})

it('exports only submitted flags, drops deleted reviewers and cascades either party', async () => {
  const { target, reporter, moderator, web, queue, input } = await setup()
  const { id } = await web.create({ ...input, description: 'Example' })
  await queue.updateStatus({ id, status: ReportStatus.RESOLVED, reviewNotes: 'Private' })
  const exports = new AccountExportRepository(db)
  expect((await exports.content(target.id)).userFlags).toEqual([])
  expect((await exports.content(reporter.id)).userFlags).toEqual([
    {
      id,
      ...input,
      description: 'Example',
      status: ReportStatus.RESOLVED,
      createdAt: expect.any(Date),
    },
  ])
  const accounts = createAccountDeletionRepository(db)
  await accounts.deleteAccount({ id: moderator.id })
  expect(await db.userFlag.findUnique({ where: { id } })).toMatchObject({ reviewedById: null })
  await accounts.deleteAccount({ id: reporter.id })
  expect(await db.userFlag.findUnique({ where: { id } })).toBeNull()

  const other = await fixtures.createUser()
  const second = await userFlagsRouter.createCaller(context(other)).create(input)
  await accounts.deleteAccount({ id: target.id })
  expect(await db.userFlag.findUnique({ where: { id: second.id } })).toBeNull()
})
