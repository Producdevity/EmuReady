import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { NotificationWorker } from '@/features/notifications/server/worker/notification.worker'
import { createReportMuteRouter } from '@/features/reports/mute/server/report-mute.router'
import { type ListingType } from '@/schemas/common'
import { reportMutes } from '@/server/api/reports-composition'
import {
  recordCommentCreated,
  recordCommentVoted,
} from '@/server/notifications/events/comment-events'
import {
  recordAbuseReportResolved,
  recordDeveloperVerified,
  recordReportDecision,
  recordReportVoted,
} from '@/server/notifications/events/report-events'
import {
  ApprovalStatus,
  NotificationEventStatus,
  NotificationType,
  type Prisma,
  ReportReason,
  ReportStatus,
  type User,
} from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-mute')
const db = fixtures.db
const reportMuteRouter = createReportMuteRouter(reportMutes)
const worker = new NotificationWorker(db)
const startedAt = new Date()

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
})
afterAll(fixtures.cleanup)

function mutes(user: User) {
  return reportMuteRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    session: {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions: [],
        showNsfw: false,
      },
    },
  })
}

async function notify(record: (tx: Prisma.TransactionClient) => Promise<void>) {
  await db.$transaction(record)
  while ((await worker.runOnce()) > 0) {}
  expect(
    await db.notificationEvent.findMany({
      where: { status: { not: NotificationEventStatus.DONE }, createdAt: { gte: startedAt } },
      select: { type: true, status: true, lastError: true },
    }),
  ).toEqual([])
}

async function receivedTypes(user: User) {
  const rows = await db.notification.findMany({
    where: { userId: user.id },
    select: { type: true },
  })
  return rows.map((row) => row.type).sort()
}

interface Kind {
  kind: ListingType
  createReport: (authorId: string, status?: ApprovalStatus) => Promise<string>
  createComment: (reportId: string, userId: string) => Promise<{ id: string }>
  deleteComment: (id: string) => Promise<unknown>
  flag: (reportId: string, userId: string) => Promise<{ id: string }>
  savedMutes: (reportId: string) => Promise<{ userId: string; isEnabled: boolean }[]>
}

const kinds: Kind[] = [
  {
    kind: 'handheld',
    createReport: async (authorId, status = ApprovalStatus.APPROVED) => {
      const [game, device] = await Promise.all([fixtures.createGame(), fixtures.createDevice()])
      const target = { gameId: game.id, deviceId: device.id }
      return (await fixtures.createListing(catalog, target, { authorId, status })).id
    },
    createComment: fixtures.createComment,
    deleteComment: (id) => db.comment.update({ where: { id }, data: { deletedAt: new Date() } }),
    flag: (listingId, reportedById) =>
      db.listingReport.create({ data: { listingId, reportedById, reason: ReportReason.SPAM } }),
    savedMutes: (listingId) =>
      db.listingNotificationPreference.findMany({
        where: { listingId },
        select: { userId: true, isEnabled: true },
      }),
  },
  {
    kind: 'pc',
    createReport: async (authorId, status = ApprovalStatus.APPROVED) => {
      const [game, cpu] = await Promise.all([fixtures.createGame(), fixtures.createCpu()])
      const target = { gameId: game.id, cpuId: cpu.id }
      return (await fixtures.createPcListing(catalog, target, { authorId, status })).id
    },
    createComment: fixtures.createPcComment,
    deleteComment: (id) =>
      db.pcListingComment.update({ where: { id }, data: { deletedAt: new Date() } }),
    flag: (pcListingId, reportedById) =>
      db.pcListingReport.create({ data: { pcListingId, reportedById, reason: ReportReason.SPAM } }),
    savedMutes: (pcListingId) =>
      db.pcListingNotificationPreference.findMany({
        where: { pcListingId },
        select: { userId: true, isEnabled: true },
      }),
  },
]

describe.each(kinds)('muting one $kind report', (kind) => {
  function vote(reportId: string, voter: User) {
    return notify((tx) =>
      recordReportVoted(tx, {
        listingId: reportId,
        listingType: kind.kind,
        userId: voter.id,
        action: 'created',
        value: true,
      }),
    )
  }

  it('stops notifications while muted and brings them back after unmuting', async () => {
    const [author, first, second] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    const reportId = await kind.createReport(author.id)

    await mutes(author).set({ kind: kind.kind, reportId, muted: true })
    await vote(reportId, first)
    expect(await receivedTypes(author)).toEqual([])

    await mutes(author).set({ kind: kind.kind, reportId, muted: false })
    await vote(reportId, second)
    expect(await receivedTypes(author)).toEqual([NotificationType.LISTING_VOTE_UP])
    expect(await kind.savedMutes(reportId)).toEqual([{ userId: author.id, isEnabled: true }])
  })

  it("ignores another user's mute and the author's mute of another report", async () => {
    const [author, other, voter] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    const [reportId, otherReportId] = await Promise.all([
      kind.createReport(author.id),
      kind.createReport(author.id),
    ])
    await mutes(other).set({ kind: kind.kind, reportId, muted: true })
    await mutes(author).set({ kind: kind.kind, reportId: otherReportId, muted: true })

    await vote(reportId, voter)

    expect(await receivedTypes(author)).toEqual([NotificationType.LISTING_VOTE_UP])
  })

  it.each([
    { muted: false, expected: 'delivers' },
    { muted: true, expected: 'stops' },
  ])('$expected every notification about the report when muted is $muted', async ({ muted }) => {
    const [author, actor] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id)
    const comment = await kind.createComment(reportId, author.id)
    await db.notificationPreference.createMany({
      data: [NotificationType.LISTING_VOTE_DOWN, NotificationType.COMMENT_DOWNVOTED].map(
        (type) => ({ userId: author.id, type, inAppEnabled: true }),
      ),
    })
    await mutes(author).set({ kind: kind.kind, reportId, muted })
    const report = { reportType: kind.kind, reportId, actorId: actor.id }
    const comments = { listingType: kind.kind, userId: actor.id }

    await notify(async (tx) => {
      const [topLevel, reply] = await Promise.all([
        kind.createComment(reportId, actor.id),
        kind.createComment(reportId, actor.id),
      ])
      await recordCommentCreated(tx, {
        ...comments,
        reportId,
        commentId: topLevel.id,
        parentId: null,
      })
      await recordCommentCreated(tx, {
        ...comments,
        reportId,
        commentId: reply.id,
        parentId: comment.id,
      })
      await recordDeveloperVerified(tx, report)
      await recordReportDecision(tx, {
        ...report,
        status: ApprovalStatus.REJECTED,
        reason: null,
      })
      await recordReportDecision(tx, {
        ...report,
        status: ApprovalStatus.APPROVED,
        reason: null,
      })
      await recordAbuseReportResolved(tx, {
        ...report,
        abuseReportId: crypto.randomUUID(),
        reporterId: author.id,
        status: ReportStatus.RESOLVED,
      })
    })
    // An actor is announced once per subject, so each direction needs its own voter.
    for (const value of [true, false]) {
      const voter = await fixtures.createUser()
      await notify(async (tx) => {
        const action = 'created'
        const change = { listingType: kind.kind, userId: voter.id, action, value } as const
        await recordReportVoted(tx, { ...change, listingId: reportId })
        await recordCommentVoted(tx, { ...change, commentId: comment.id })
      })
    }

    const everyType = [
      NotificationType.LISTING_COMMENT,
      NotificationType.COMMENT_REPLY,
      NotificationType.LISTING_VOTE_UP,
      NotificationType.LISTING_VOTE_DOWN,
      NotificationType.COMMENT_UPVOTED,
      NotificationType.COMMENT_DOWNVOTED,
      NotificationType.LISTING_DEVELOPER_VERIFIED,
      NotificationType.LISTING_REJECTED,
      NotificationType.LISTING_APPROVED,
      NotificationType.REPORT_STATUS_CHANGED,
    ].sort()
    expect(await receivedTypes(author)).toEqual(muted ? [] : everyType)
  })

  it('offers muting only to people the report can notify, or who muted it', async () => {
    const [author, commenter, flagger, visitor] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    const reportId = await kind.createReport(author.id)
    const target = { kind: kind.kind, reportId }
    const comment = await kind.createComment(reportId, commenter.id)
    await kind.flag(reportId, flagger.id)

    for (const user of [author, commenter, flagger]) {
      expect(await mutes(user).get(target)).toEqual({ muted: false, canMute: true })
    }
    expect(await mutes(visitor).get(target)).toEqual({ muted: false, canMute: false })

    await kind.deleteComment(comment.id)
    expect(await mutes(commenter).get(target)).toEqual({ muted: false, canMute: false })
    await mutes(commenter).set({ ...target, muted: true })
    expect(await mutes(commenter).get(target)).toEqual({ muted: true, canMute: true })
    expect(await mutes(commenter).set({ ...target, muted: false })).toEqual({
      muted: false,
      canMute: false,
    })
  })

  it('refuses a report the viewer may not see', async () => {
    const [author, visitor] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.REJECTED)
    const target = { kind: kind.kind, reportId }

    await expect(mutes(visitor).get(target)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(mutes(visitor).set({ ...target, muted: true })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    expect(await kind.savedMutes(reportId)).toEqual([])
  })

  it.each(['author', 'viewer'])('refuses a report when the %s blocked the other', async (by) => {
    const [author, viewer] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id)
    const target = { kind: kind.kind, reportId }
    const [blocker, blocked] = by === 'author' ? [author, viewer] : [viewer, author]
    await db.userBlock.create({ data: { blockerId: blocker.id, blockedId: blocked.id } })

    await expect(mutes(viewer).get(target)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(mutes(viewer).set({ ...target, muted: true })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    expect(await kind.savedMutes(reportId)).toEqual([])
  })
})
