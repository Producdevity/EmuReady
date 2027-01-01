import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { type ListingType } from '@/schemas/common'
import {
  recordCommentCreated,
  recordCommentVoted,
} from '@/server/notifications/events/comment-events'
import {
  recordAbuseReportCreated,
  recordAbuseReportResolved,
  recordDeveloperVerified,
  recordReportDecision,
  recordReportVoted,
} from '@/server/notifications/events/report-events'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  ReportStatus,
} from '@orm/client'
import { createUsers, db, setupNotificationDatabase } from './notifications.fixtures'

setupNotificationDatabase()

const reportSubject = {
  handheld: NotificationSubjectType.LISTING,
  pc: NotificationSubjectType.PC_LISTING,
} satisfies Record<ListingType, NotificationSubjectType>

const commentSubject = {
  handheld: NotificationSubjectType.COMMENT,
  pc: NotificationSubjectType.PC_COMMENT,
} satisfies Record<ListingType, NotificationSubjectType>

const kinds = ['handheld', 'pc'] as const

async function eventsAbout(subjectId: string) {
  const events = await db.notificationEvent.findMany({
    where: { subjectId },
    select: { type: true, actorId: true, subjectType: true, params: true, dedupeKey: true },
  })
  return events.sort((a, b) => a.type.localeCompare(b.type))
}

describe.each(kinds)('events about a %s report', (kind) => {
  const subjectType = reportSubject[kind]

  it('records an approval and the publication of the report, whatever reason came with it', async () => {
    const [moderator] = await createUsers('moderator')
    const reportId = randomUUID()

    await db.$transaction((tx) =>
      recordReportDecision(tx, {
        reportType: kind,
        reportId,
        actorId: moderator.id,
        status: ApprovalStatus.APPROVED,
        reason: 'ignored',
      }),
    )

    const base = { actorId: moderator.id, subjectType, params: {}, dedupeKey: null }
    expect(await eventsAbout(reportId)).toEqual([
      { type: NotificationEventType.LISTING_APPROVED, ...base },
      { type: NotificationEventType.LISTING_PUBLISHED, ...base },
    ])
  })

  it('records a vote keyed by voter and report', async () => {
    const [voter] = await createUsers('voter')
    const reportId = randomUUID()

    await db.$transaction((tx) =>
      recordReportVoted(tx, {
        listingId: reportId,
        listingType: kind,
        userId: voter.id,
        action: 'created',
        value: false,
      }),
    )

    expect(await eventsAbout(reportId)).toEqual([
      {
        type: NotificationEventType.LISTING_VOTED,
        actorId: voter.id,
        subjectType,
        params: { value: false },
        dedupeKey: `LISTING_VOTED:${subjectType}:${reportId}:${voter.id}`,
      },
    ])
  })

  it('records a verification once per developer, so re-verifying does not notify again', async () => {
    const [developer, other] = await createUsers('developer', 'other')
    const reportId = randomUUID()
    const verify = (actorId: string) =>
      db.$transaction((tx) => recordDeveloperVerified(tx, { reportType: kind, reportId, actorId }))

    await verify(developer.id)
    await verify(developer.id)

    expect(await eventsAbout(reportId)).toEqual([
      {
        type: NotificationEventType.LISTING_DEVELOPER_VERIFIED,
        actorId: developer.id,
        subjectType,
        params: {},
        dedupeKey: `LISTING_DEVELOPER_VERIFIED:${subjectType}:${reportId}:${developer.id}`,
      },
    ])

    await verify(other.id)

    expect(await eventsAbout(reportId)).toHaveLength(2)
  })

  it('records the creation and the resolution of an abuse report', async () => {
    const [reporter, moderator] = await createUsers('reporter', 'moderator')
    const reportId = randomUUID()
    const abuseReportId = randomUUID()
    const abuseReport = { reportType: kind, reportId, abuseReportId, reporterId: reporter.id }

    await db.$transaction(async (tx) => {
      await recordAbuseReportCreated(tx, abuseReport)
      await recordAbuseReportResolved(tx, {
        ...abuseReport,
        actorId: moderator.id,
        status: ReportStatus.RESOLVED,
      })
    })

    expect(await eventsAbout(reportId)).toEqual([
      {
        type: NotificationEventType.ABUSE_REPORT_CREATED,
        actorId: reporter.id,
        subjectType,
        params: { abuseReportId },
        dedupeKey: null,
      },
      {
        type: NotificationEventType.ABUSE_REPORT_RESOLVED,
        actorId: moderator.id,
        subjectType,
        params: { abuseReportId, reporterId: reporter.id, status: ReportStatus.RESOLVED },
        dedupeKey: null,
      },
    ])
  })

  it('records a comment on the report, and a reply with the comment it answers', async () => {
    const [commenter] = await createUsers('commenter')
    const reportId = randomUUID()
    const commentId = randomUUID()
    const replyId = randomUUID()
    const comment = { listingType: kind, reportId, userId: commenter.id }

    await db.$transaction(async (tx) => {
      await recordCommentCreated(tx, { ...comment, commentId, parentId: null })
      await recordCommentCreated(tx, { ...comment, commentId: replyId, parentId: commentId })
    })

    const base = { actorId: commenter.id, subjectType, dedupeKey: null }
    expect(await eventsAbout(reportId)).toEqual([
      {
        type: NotificationEventType.COMMENT_REPLIED,
        params: { commentId: replyId, parentId: commentId },
        ...base,
      },
      { type: NotificationEventType.LISTING_COMMENTED, params: { commentId }, ...base },
    ])
  })

  it('records a vote on a comment keyed by voter and comment', async () => {
    const [voter] = await createUsers('voter')
    const commentId = randomUUID()

    await db.$transaction((tx) =>
      recordCommentVoted(tx, {
        listingType: kind,
        commentId,
        userId: voter.id,
        action: 'created',
        value: true,
      }),
    )

    expect(await eventsAbout(commentId)).toEqual([
      {
        type: NotificationEventType.COMMENT_VOTED,
        actorId: voter.id,
        subjectType: commentSubject[kind],
        params: { value: true },
        dedupeKey: `COMMENT_VOTED:${commentSubject[kind]}:${commentId}:${voter.id}`,
      },
    ])
  })
})

describe('decisions on a report', () => {
  function decide(
    reportId: string,
    actorId: string,
    decision: { status: ApprovalStatus; reason: string | null },
  ) {
    return db.$transaction((tx) =>
      recordReportDecision(tx, { reportType: 'handheld', reportId, actorId, ...decision }),
    )
  }

  it('record nothing when a report is reset to pending', async () => {
    const [moderator] = await createUsers('moderator')
    const reportId = randomUUID()

    await decide(reportId, moderator.id, { status: ApprovalStatus.PENDING, reason: null })

    expect(await eventsAbout(reportId)).toEqual([])
  })

  it.each(['Missing settings', null])(
    'record a rejection with the reason %s and no publication',
    async (reason) => {
      const [moderator] = await createUsers('moderator')
      const reportId = randomUUID()

      await decide(reportId, moderator.id, { status: ApprovalStatus.REJECTED, reason })

      expect(await eventsAbout(reportId)).toEqual([
        {
          type: NotificationEventType.LISTING_REJECTED,
          actorId: moderator.id,
          subjectType: NotificationSubjectType.LISTING,
          params: { reason },
          dedupeKey: null,
        },
      ])
    },
  )

  it('record every publication, since the worker notifies only for the first', async () => {
    const [moderator] = await createUsers('moderator')
    const reportId = randomUUID()
    const approval = { status: ApprovalStatus.APPROVED, reason: null }

    await decide(reportId, moderator.id, approval)
    await decide(reportId, moderator.id, approval)

    expect((await eventsAbout(reportId)).map((event) => event.type)).toEqual([
      NotificationEventType.LISTING_APPROVED,
      NotificationEventType.LISTING_APPROVED,
      NotificationEventType.LISTING_PUBLISHED,
      NotificationEventType.LISTING_PUBLISHED,
    ])
  })

  it('roll their events back with the transaction', async () => {
    const [moderator] = await createUsers('moderator')
    const reportId = randomUUID()

    await expect(
      db.$transaction(async (tx) => {
        await recordReportDecision(tx, {
          reportType: 'handheld',
          reportId,
          actorId: moderator.id,
          status: ApprovalStatus.APPROVED,
          reason: null,
        })
        throw new Error('rollback')
      }),
    ).rejects.toThrow('rollback')

    expect(await eventsAbout(reportId)).toEqual([])
  })
})

type VoteAction = 'created' | 'updated' | 'deleted'

describe.each([
  {
    target: 'report',
    record: (subjectId: string, userId: string, action: VoteAction) =>
      db.$transaction((tx) =>
        recordReportVoted(tx, {
          listingId: subjectId,
          listingType: 'handheld',
          userId,
          action,
          value: true,
        }),
      ),
  },
  {
    target: 'comment',
    record: (subjectId: string, userId: string, action: VoteAction) =>
      db.$transaction((tx) =>
        recordCommentVoted(tx, {
          listingType: 'handheld',
          commentId: subjectId,
          userId,
          action,
          value: true,
        }),
      ),
  },
])('votes on a $target', ({ record }) => {
  it.each(['updated', 'deleted'] as const)('record nothing when a vote is %s', async (action) => {
    const [voter] = await createUsers('voter')
    const subjectId = randomUUID()

    await record(subjectId, voter.id, action)

    expect(await eventsAbout(subjectId)).toEqual([])
  })

  it('record one event per voter, also when a voter votes again after removing the vote', async () => {
    const [first, second] = await createUsers('first', 'second')
    const subjectId = randomUUID()

    await record(subjectId, first.id, 'created')
    await record(subjectId, first.id, 'deleted')
    await record(subjectId, first.id, 'created')
    await record(subjectId, second.id, 'created')

    const actors = (await eventsAbout(subjectId)).map((event) => event.actorId)
    expect(actors).toHaveLength(2)
    expect(new Set(actors)).toEqual(new Set([first.id, second.id]))
  })
})
