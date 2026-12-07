import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  type Prisma,
} from '@orm/client'
import { recordReportDecision, recordReportVoted } from './report-events'

const create = vi.fn()
const tx = { notificationEvent: { create } } as unknown as Prisma.TransactionClient

beforeEach(() => {
  vi.clearAllMocks()
  create.mockResolvedValue({ id: 'event-1' })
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

  it('records an approval without params', async () => {
    await recordReportDecision(tx, {
      reportType: 'pc',
      reportId: 'pc-1',
      actorId: 'moderator-1',
      status: ApprovalStatus.APPROVED,
      reason: 'ignored',
    })
    expect(create).toHaveBeenCalledWith({
      data: {
        type: NotificationEventType.LISTING_APPROVED,
        actorId: 'moderator-1',
        subjectType: NotificationSubjectType.PC_LISTING,
        subjectId: 'pc-1',
        params: {},
      },
      select: { id: true },
    })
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
  })
})

describe('recordReportVoted', () => {
  it.each(['created', 'updated'] as const)(
    'records LISTING_VOTED when a vote is %s',
    async (action) => {
      await recordReportVoted(tx, {
        listingId: 'pc-1',
        listingType: 'pc',
        userId: 'voter-1',
        action,
        value: false,
      })
      expect(create).toHaveBeenCalledWith({
        data: {
          type: NotificationEventType.LISTING_VOTED,
          actorId: 'voter-1',
          subjectType: NotificationSubjectType.PC_LISTING,
          subjectId: 'pc-1',
          params: { value: false },
        },
        select: { id: true },
      })
    },
  )

  it('records nothing when a vote is removed', async () => {
    await recordReportVoted(tx, {
      listingId: 'listing-1',
      listingType: 'handheld',
      userId: 'voter-1',
      action: 'deleted',
      value: true,
    })
    expect(create).not.toHaveBeenCalled()
  })
})
