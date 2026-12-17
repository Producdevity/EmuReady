import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  recordCommentCreated,
  recordCommentVoted,
} from '@/server/notifications/events/comment-events'
import {
  recordDeveloperVerified,
  recordReportDecision,
  recordReportPublished,
  recordReportVoted,
} from '@/server/notifications/events/report-events'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  type User,
} from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('notification-events')
const { db } = fixtures
const subjectIds: string[] = []
let actor: User
let otherActor: User

beforeAll(async () => {
  actor = await fixtures.createUser()
  otherActor = await fixtures.createUser()
})

afterAll(async () => {
  await db.notificationEvent.deleteMany({ where: { subjectId: { in: subjectIds } } })
  await fixtures.cleanup()
})

function newSubject() {
  const id = randomUUID()
  subjectIds.push(id)
  return id
}

function eventsOn(subjectId: string) {
  return db.notificationEvent.findMany({
    where: { subjectId },
    orderBy: { createdAt: 'asc' },
    select: { type: true, actorId: true, subjectType: true, params: true, dedupeKey: true },
  })
}

describe('comment events', () => {
  it('records a top-level comment on the report it belongs to', async () => {
    const reportId = newSubject()
    await db.$transaction((tx) =>
      recordCommentCreated(tx, {
        listingType: 'handheld',
        reportId,
        commentId: 'comment-1',
        parentId: null,
        userId: actor.id,
      }),
    )

    expect(await eventsOn(reportId)).toEqual([
      {
        type: NotificationEventType.LISTING_COMMENTED,
        actorId: actor.id,
        subjectType: NotificationSubjectType.LISTING,
        params: { commentId: 'comment-1' },
        dedupeKey: null,
      },
    ])
  })

  it('records a reply with its parent comment on a PC Report', async () => {
    const reportId = newSubject()
    await db.$transaction((tx) =>
      recordCommentCreated(tx, {
        listingType: 'pc',
        reportId,
        commentId: 'reply-1',
        parentId: 'comment-1',
        userId: actor.id,
      }),
    )

    expect(await eventsOn(reportId)).toEqual([
      {
        type: NotificationEventType.COMMENT_REPLIED,
        actorId: actor.id,
        subjectType: NotificationSubjectType.PC_LISTING,
        params: { commentId: 'reply-1', parentId: 'comment-1' },
        dedupeKey: null,
      },
    ])
  })

  it.each([
    { listingType: 'handheld', subjectType: NotificationSubjectType.COMMENT, value: false },
    { listingType: 'pc', subjectType: NotificationSubjectType.PC_COMMENT, value: true },
  ] as const)('records one vote event per voter on a $listingType comment', async (scenario) => {
    const commentId = newSubject()
    const vote = (userId: string, action: 'created' | 'updated' | 'deleted') =>
      db.$transaction((tx) =>
        recordCommentVoted(tx, {
          listingType: scenario.listingType,
          commentId,
          userId,
          action,
          value: scenario.value,
        }),
      )

    await vote(actor.id, 'created')
    await vote(actor.id, 'deleted')
    await vote(actor.id, 'created')
    await vote(actor.id, 'updated')
    await vote(otherActor.id, 'created')

    const events = await eventsOn(commentId)
    expect(events).toHaveLength(2)
    expect(new Set(events.map((event) => event.actorId))).toEqual(
      new Set([actor.id, otherActor.id]),
    )
    expect(events).toEqual(
      expect.arrayContaining([
        {
          type: NotificationEventType.COMMENT_VOTED,
          actorId: actor.id,
          subjectType: scenario.subjectType,
          params: { value: scenario.value },
          dedupeKey: `COMMENT_VOTED:${scenario.subjectType}:${commentId}:${actor.id}`,
        },
      ]),
    )
  })

  it.each(['updated', 'deleted'] as const)('records nothing when a vote is %s', async (action) => {
    const commentId = newSubject()
    await db.$transaction((tx) =>
      recordCommentVoted(tx, {
        listingType: 'handheld',
        commentId,
        userId: actor.id,
        action,
        value: false,
      }),
    )

    expect(await eventsOn(commentId)).toEqual([])
  })
})

describe('report decision events', () => {
  function decide(reportType: 'handheld' | 'pc', reportId: string, status: ApprovalStatus) {
    return db.$transaction((tx) =>
      recordReportDecision(tx, {
        reportType,
        reportId,
        actorId: actor.id,
        status,
        reason: status === ApprovalStatus.REJECTED ? 'Missing settings' : 'ignored',
      }),
    )
  }

  it('records nothing when a report is reset to pending', async () => {
    const reportId = newSubject()
    await decide('handheld', reportId, ApprovalStatus.PENDING)
    expect(await eventsOn(reportId)).toEqual([])
  })

  it('records an approval for the author and a publication of the report', async () => {
    const reportId = newSubject()
    await decide('pc', reportId, ApprovalStatus.APPROVED)

    const base = {
      actorId: actor.id,
      subjectType: NotificationSubjectType.PC_LISTING,
      params: {},
      dedupeKey: null,
    }
    expect((await eventsOn(reportId)).toSorted((a, b) => a.type.localeCompare(b.type))).toEqual([
      { ...base, type: NotificationEventType.LISTING_APPROVED },
      { ...base, type: NotificationEventType.LISTING_PUBLISHED },
    ])
  })

  it('records a rejection with its reason', async () => {
    const reportId = newSubject()
    await decide('handheld', reportId, ApprovalStatus.REJECTED)

    expect(await eventsOn(reportId)).toEqual([
      {
        type: NotificationEventType.LISTING_REJECTED,
        actorId: actor.id,
        subjectType: NotificationSubjectType.LISTING,
        params: { reason: 'Missing settings' },
        dedupeKey: null,
      },
    ])
  })

  it('records every publication, since the worker notifies only for the first', async () => {
    const reportId = newSubject()
    const publish = () =>
      db.$transaction((tx) =>
        recordReportPublished(tx, { reportType: 'handheld', reportId, actorId: actor.id }),
      )
    await publish()
    await publish()

    expect(await eventsOn(reportId)).toHaveLength(2)
  })
})

describe('report vote events', () => {
  function vote(reportId: string, userId: string, action: 'created' | 'updated' | 'deleted') {
    return db.$transaction((tx) =>
      recordReportVoted(tx, {
        listingId: reportId,
        listingType: 'pc',
        userId,
        action,
        value: false,
      }),
    )
  }

  it('records one event per voter, however often the vote is removed and cast again', async () => {
    const reportId = newSubject()
    await vote(reportId, actor.id, 'created')
    await vote(reportId, actor.id, 'deleted')
    await vote(reportId, actor.id, 'created')
    await vote(reportId, otherActor.id, 'created')

    const events = await eventsOn(reportId)
    expect(events).toHaveLength(2)
    expect(new Set(events.map((event) => event.actorId))).toEqual(
      new Set([actor.id, otherActor.id]),
    )
    expect(events).toContainEqual({
      type: NotificationEventType.LISTING_VOTED,
      actorId: actor.id,
      subjectType: NotificationSubjectType.PC_LISTING,
      params: { value: false },
      dedupeKey: `LISTING_VOTED:PC_LISTING:${reportId}:${actor.id}`,
    })
  })

  it.each(['updated', 'deleted'] as const)('records nothing when a vote is %s', async (action) => {
    const reportId = newSubject()
    await vote(reportId, actor.id, action)
    expect(await eventsOn(reportId)).toEqual([])
  })
})

describe('developer verification events', () => {
  it('records the verification once per developer and report', async () => {
    const reportId = newSubject()
    const verify = () =>
      db.$transaction((tx) =>
        recordDeveloperVerified(tx, { reportType: 'handheld', reportId, actorId: actor.id }),
      )
    await verify()
    await verify()

    expect(await eventsOn(reportId)).toEqual([
      {
        type: NotificationEventType.LISTING_DEVELOPER_VERIFIED,
        actorId: actor.id,
        subjectType: NotificationSubjectType.LISTING,
        params: {},
        dedupeKey: `LISTING_DEVELOPER_VERIFIED:LISTING:${reportId}:${actor.id}`,
      },
    ])
  })
})
