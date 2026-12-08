import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  type Prisma,
} from '@orm/client'
import {
  recordDeveloperVerified,
  recordReportDecision,
  recordReportPublished,
  recordReportVoted,
} from './report-events'

const create = vi.fn()
const createMany = vi.fn()
const tx = { notificationEvent: { create, createMany } } as unknown as Prisma.TransactionClient

beforeEach(() => {
  vi.clearAllMocks()
  create.mockResolvedValue({ id: 'event-1' })
  createMany.mockResolvedValue({ count: 1 })
})

describe('recordReportDecision', () => {
  it('records nothing when a report is reset to pending', async () => {
    await recordReportDecision(tx, {
      reportType: 'handheld',
      reportId: 'listing-1',
      actorId: 'moderator-1',
      status: ApprovalStatus.PENDING,
      reason: null,
    })
    expect(create).not.toHaveBeenCalled()
  })

  it('records an approval for the author and a publication of the report', async () => {
    await recordReportDecision(tx, {
      reportType: 'pc',
      reportId: 'pc-1',
      actorId: 'moderator-1',
      status: ApprovalStatus.APPROVED,
      reason: 'ignored',
    })
    const subject = {
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.PC_LISTING,
      subjectId: 'pc-1',
      params: {},
    }
    expect(create.mock.calls).toEqual([
      [
        {
          data: { type: NotificationEventType.LISTING_APPROVED, ...subject },
          select: { id: true },
        },
      ],
      [
        {
          data: { type: NotificationEventType.LISTING_PUBLISHED, ...subject },
          select: { id: true },
        },
      ],
    ])
    expect(createMany).not.toHaveBeenCalled()
  })

  it('records a rejection with its reason', async () => {
    await recordReportDecision(tx, {
      reportType: 'handheld',
      reportId: 'listing-1',
      actorId: 'moderator-1',
      status: ApprovalStatus.REJECTED,
      reason: 'Missing settings',
    })
    expect(create).toHaveBeenCalledWith({
      data: {
        type: NotificationEventType.LISTING_REJECTED,
        actorId: 'moderator-1',
        subjectType: NotificationSubjectType.LISTING,
        subjectId: 'listing-1',
        params: { reason: 'Missing settings' },
      },
      select: { id: true },
    })
    expect(createMany).not.toHaveBeenCalled()
  })
})

describe('recordReportPublished', () => {
  it('records every publication, since the worker notifies only for the first', async () => {
    await recordReportPublished(tx, {
      reportType: 'handheld',
      reportId: 'listing-1',
      actorId: 'author-1',
    })
    expect(create).toHaveBeenCalledExactlyOnceWith({
      data: {
        type: NotificationEventType.LISTING_PUBLISHED,
        actorId: 'author-1',
        subjectType: NotificationSubjectType.LISTING,
        subjectId: 'listing-1',
        params: {},
      },
      select: { id: true },
    })
    expect(createMany).not.toHaveBeenCalled()
  })
})

describe('recordReportVoted', () => {
  function vote(userId: string, action: 'created' | 'updated' | 'deleted') {
    return recordReportVoted(tx, {
      listingId: 'pc-1',
      listingType: 'pc',
      userId,
      action,
      value: false,
    })
  }

  it('records LISTING_VOTED for a new vote, keyed by voter and report', async () => {
    await vote('voter-1', 'created')
    expect(create).not.toHaveBeenCalled()
    expect(createMany).toHaveBeenCalledWith({
      data: {
        type: NotificationEventType.LISTING_VOTED,
        actorId: 'voter-1',
        subjectType: NotificationSubjectType.PC_LISTING,
        subjectId: 'pc-1',
        params: { value: false },
        dedupeKey: 'LISTING_VOTED:PC_LISTING:pc-1:voter-1',
      },
      skipDuplicates: true,
    })
  })

  it.each(['updated', 'deleted'] as const)('records nothing when a vote is %s', async (action) => {
    await vote('voter-1', action)
    expect(createMany).not.toHaveBeenCalled()
  })

  it('uses the same key when a voter votes again after removing the vote', async () => {
    await vote('voter-1', 'created')
    await vote('voter-1', 'deleted')
    createMany.mockResolvedValueOnce({ count: 0 })
    await expect(vote('voter-1', 'created')).resolves.toBeUndefined()

    const keys = createMany.mock.calls.map((call) => call[0].data.dedupeKey)
    expect(keys).toEqual([
      'LISTING_VOTED:PC_LISTING:pc-1:voter-1',
      'LISTING_VOTED:PC_LISTING:pc-1:voter-1',
    ])
  })

  it('keys two voters apart', async () => {
    await vote('voter-1', 'created')
    await vote('voter-2', 'created')
    const keys = createMany.mock.calls.map((call) => call[0].data.dedupeKey)
    expect(new Set(keys).size).toBe(2)
  })
})

describe('recordDeveloperVerified', () => {
  it('keys the event by developer and report, so re-verifying does not notify again', async () => {
    const input = { reportType: 'handheld' as const, reportId: 'listing-1', actorId: 'developer-1' }
    await recordDeveloperVerified(tx, input)
    await recordDeveloperVerified(tx, input)
    expect(createMany).toHaveBeenCalledTimes(2)
    expect(createMany).toHaveBeenNthCalledWith(1, createMany.mock.calls[1]?.[0])
    expect(createMany).toHaveBeenNthCalledWith(2, {
      data: {
        type: NotificationEventType.LISTING_DEVELOPER_VERIFIED,
        actorId: 'developer-1',
        subjectType: NotificationSubjectType.LISTING,
        subjectId: 'listing-1',
        params: {},
        dedupeKey: 'LISTING_DEVELOPER_VERIFIED:LISTING:listing-1:developer-1',
      },
      skipDuplicates: true,
    })
  })
})
