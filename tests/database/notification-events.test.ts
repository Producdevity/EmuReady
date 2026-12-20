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
  recordReportPublished,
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

describe.each(kinds)('%s report events', (kind) => {
  describe('recordReportDecision', () => {
    function decide(input: {
      reportId: string
      actorId: string
      status: ApprovalStatus
      reason: string | null
    }) {
      return db.$transaction((tx) => recordReportDecision(tx, { reportType: kind, ...input }))
    }

    it('records nothing when a report is reset to pending', async () => {
      const [moderator] = await createUsers('moderator')
      const reportId = randomUUID()

      await decide({
        reportId,
        actorId: moderator.id,
        status: ApprovalStatus.PENDING,
        reason: null,
      })

      expect(await eventsAbout(reportId)).toEqual([])
    })

    it('records an approval and the publication of the report, whatever reason came with it', async () => {
      const [moderator] = await createUsers('moderator')
      const reportId = randomUUID()

      await decide({
        reportId,
        actorId: moderator.id,
        status: ApprovalStatus.APPROVED,
        reason: 'ignored',
      })

      const base = {
        actorId: moderator.id,
        subjectType: reportSubject[kind],
        params: {},
        dedupeKey: null,
      }
      expect(await eventsAbout(reportId)).toEqual([
        { type: NotificationEventType.LISTING_APPROVED, ...base },
        { type: NotificationEventType.LISTING_PUBLISHED, ...base },
      ])
    })

    it('records a rejection with its reason and no publication', async () => {
      const [moderator] = await createUsers('moderator')
      const reportId = randomUUID()

      await decide({
        reportId,
        actorId: moderator.id,
        status: ApprovalStatus.REJECTED,
        reason: 'Missing settings',
      })

      expect(await eventsAbout(reportId)).toEqual([
        {
          type: NotificationEventType.LISTING_REJECTED,
          actorId: moderator.id,
          subjectType: reportSubject[kind],
          params: { reason: 'Missing settings' },
          dedupeKey: null,
        },
      ])
    })

    it('records a rejection without a reason', async () => {
      const [moderator] = await createUsers('moderator')
      const reportId = randomUUID()

      await decide({
        reportId,
        actorId: moderator.id,
        status: ApprovalStatus.REJECTED,
        reason: null,
      })

      expect((await eventsAbout(reportId)).map((event) => event.params)).toEqual([{ reason: null }])
    })

    it('rolls its events back with the transaction', async () => {
      const [moderator] = await createUsers('moderator')
      const reportId = randomUUID()

      await expect(
        db.$transaction(async (tx) => {
          await recordReportDecision(tx, {
            reportType: kind,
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

  describe('recordReportPublished', () => {
    it('records every publication, since the worker notifies only for the first', async () => {
      const [author] = await createUsers('author')
      const reportId = randomUUID()

      for (let publication = 0; publication < 2; publication += 1) {
        await db.$transaction((tx) =>
          recordReportPublished(tx, { reportType: kind, reportId, actorId: author.id }),
        )
      }

      expect(await eventsAbout(reportId)).toEqual(
        Array.from({ length: 2 }, () => ({
          type: NotificationEventType.LISTING_PUBLISHED,
          actorId: author.id,
          subjectType: reportSubject[kind],
          params: {},
          dedupeKey: null,
        })),
      )
    })
  })

  describe('recordReportVoted', () => {
    function vote(reportId: string, userId: string, action: 'created' | 'updated' | 'deleted') {
      return db.$transaction((tx) =>
        recordReportVoted(tx, {
          listingId: reportId,
          listingType: kind,
          userId,
          action,
          value: false,
        }),
      )
    }

    it('records a new vote keyed by voter and report', async () => {
      const [voter] = await createUsers('voter')
      const reportId = randomUUID()

      await vote(reportId, voter.id, 'created')

      expect(await eventsAbout(reportId)).toEqual([
        {
          type: NotificationEventType.LISTING_VOTED,
          actorId: voter.id,
          subjectType: reportSubject[kind],
          params: { value: false },
          dedupeKey: `LISTING_VOTED:${reportSubject[kind]}:${reportId}:${voter.id}`,
        },
      ])
    })

    it.each(['updated', 'deleted'] as const)(
      'records nothing when a vote is %s',
      async (action) => {
        const [voter] = await createUsers('voter')
        const reportId = randomUUID()

        await vote(reportId, voter.id, action)

        expect(await eventsAbout(reportId)).toEqual([])
      },
    )

    it('records one event when a voter votes again after removing the vote', async () => {
      const [voter] = await createUsers('voter')
      const reportId = randomUUID()

      await vote(reportId, voter.id, 'created')
      await vote(reportId, voter.id, 'deleted')
      await vote(reportId, voter.id, 'created')

      expect(await eventsAbout(reportId)).toHaveLength(1)
    })

    it('records one event for each voter', async () => {
      const [first, second] = await createUsers('first', 'second')
      const reportId = randomUUID()

      await vote(reportId, first.id, 'created')
      await vote(reportId, second.id, 'created')

      expect(new Set((await eventsAbout(reportId)).map((event) => event.actorId))).toEqual(
        new Set([first.id, second.id]),
      )
    })
  })

  describe('recordDeveloperVerified', () => {
    it('records once per developer and report, so re-verifying does not notify again', async () => {
      const [developer, other] = await createUsers('developer', 'other')
      const reportId = randomUUID()
      const verify = (actorId: string) =>
        db.$transaction((tx) =>
          recordDeveloperVerified(tx, { reportType: kind, reportId, actorId }),
        )

      await verify(developer.id)
      await verify(developer.id)

      expect(await eventsAbout(reportId)).toEqual([
        {
          type: NotificationEventType.LISTING_DEVELOPER_VERIFIED,
          actorId: developer.id,
          subjectType: reportSubject[kind],
          params: {},
          dedupeKey: `LISTING_DEVELOPER_VERIFIED:${reportSubject[kind]}:${reportId}:${developer.id}`,
        },
      ])

      await verify(other.id)

      expect(await eventsAbout(reportId)).toHaveLength(2)
    })
  })

  describe('abuse reports', () => {
    it('records the creation and the resolution of an abuse report', async () => {
      const [reporter, moderator] = await createUsers('reporter', 'moderator')
      const reportId = randomUUID()
      const abuseReportId = randomUUID()

      await db.$transaction(async (tx) => {
        await recordAbuseReportCreated(tx, {
          reportType: kind,
          reportId,
          abuseReportId,
          reporterId: reporter.id,
        })
        await recordAbuseReportResolved(tx, {
          reportType: kind,
          reportId,
          abuseReportId,
          reporterId: reporter.id,
          actorId: moderator.id,
          status: ReportStatus.RESOLVED,
        })
      })

      expect(await eventsAbout(reportId)).toEqual([
        {
          type: NotificationEventType.ABUSE_REPORT_CREATED,
          actorId: reporter.id,
          subjectType: reportSubject[kind],
          params: { abuseReportId },
          dedupeKey: null,
        },
        {
          type: NotificationEventType.ABUSE_REPORT_RESOLVED,
          actorId: moderator.id,
          subjectType: reportSubject[kind],
          params: { abuseReportId, reporterId: reporter.id, status: ReportStatus.RESOLVED },
          dedupeKey: null,
        },
      ])
    })
  })
})

describe.each(kinds)('%s comment events', (kind) => {
  describe('recordCommentCreated', () => {
    function created(input: {
      reportId: string
      commentId: string
      parentId: string | null
      userId: string
    }) {
      return db.$transaction((tx) => recordCommentCreated(tx, { listingType: kind, ...input }))
    }

    it('records a comment on the report for a top-level comment', async () => {
      const [commenter] = await createUsers('commenter')
      const reportId = randomUUID()
      const commentId = randomUUID()

      await created({ reportId, commentId, parentId: null, userId: commenter.id })

      expect(await eventsAbout(reportId)).toEqual([
        {
          type: NotificationEventType.LISTING_COMMENTED,
          actorId: commenter.id,
          subjectType: reportSubject[kind],
          params: { commentId },
          dedupeKey: null,
        },
      ])
    })

    it('records a reply with the comment it answers', async () => {
      const [replier] = await createUsers('replier')
      const reportId = randomUUID()
      const commentId = randomUUID()
      const parentId = randomUUID()

      await created({ reportId, commentId, parentId, userId: replier.id })

      expect(await eventsAbout(reportId)).toEqual([
        {
          type: NotificationEventType.COMMENT_REPLIED,
          actorId: replier.id,
          subjectType: reportSubject[kind],
          params: { commentId, parentId },
          dedupeKey: null,
        },
      ])
    })
  })

  describe('recordCommentVoted', () => {
    function vote(commentId: string, userId: string, action: 'created' | 'updated' | 'deleted') {
      return db.$transaction((tx) =>
        recordCommentVoted(tx, { listingType: kind, commentId, userId, action, value: true }),
      )
    }

    it('records a new vote on the comment keyed by voter and comment', async () => {
      const [voter] = await createUsers('voter')
      const commentId = randomUUID()

      await vote(commentId, voter.id, 'created')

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

    it.each(['updated', 'deleted'] as const)(
      'records nothing when a vote is %s',
      async (action) => {
        const [voter] = await createUsers('voter')
        const commentId = randomUUID()

        await vote(commentId, voter.id, action)

        expect(await eventsAbout(commentId)).toEqual([])
      },
    )

    it('records one event when a voter votes again after removing the vote', async () => {
      const [voter] = await createUsers('voter')
      const commentId = randomUUID()

      await vote(commentId, voter.id, 'created')
      await vote(commentId, voter.id, 'deleted')
      await vote(commentId, voter.id, 'created')

      expect(await eventsAbout(commentId)).toHaveLength(1)
    })
  })
})
