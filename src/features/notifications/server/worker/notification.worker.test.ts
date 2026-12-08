import { beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest'
import { logger } from '@/lib/logger'
import { NotificationEventType, NotificationSubjectType, type PrismaClient } from '@orm/client'
import { MAX_ATTEMPTS, NotificationWorker, retryDelaySeconds } from './notification.worker'
import {
  type ClaimedNotificationEvent,
  NotificationEventRepository,
} from '../events/notification-event.repository'
import { NotificationRecipientsService } from '../recipients/notification-recipients.service'

vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn() } }))

const tx = {}
const prisma = {
  $transaction: vi.fn(async (operation: (client: typeof tx) => Promise<unknown>) => operation(tx)),
} as unknown as PrismaClient

function claimed(overrides: Partial<ClaimedNotificationEvent> = {}): ClaimedNotificationEvent {
  return {
    id: 'event-1',
    type: NotificationEventType.LISTING_VOTED,
    actorId: 'voter-1',
    subjectType: NotificationSubjectType.LISTING,
    subjectId: 'listing-1',
    params: { value: true },
    attempts: 1,
    ...overrides,
  }
}

let claim: MockInstance<NotificationEventRepository['claim']>
let renewLease: MockInstance<NotificationEventRepository['renewLease']>
let complete: MockInstance<NotificationEventRepository['complete']>
let fail: MockInstance<NotificationEventRepository['fail']>
let reschedule: MockInstance<NotificationEventRepository['reschedule']>
let deliver: MockInstance<NotificationRecipientsService['deliver']>

beforeEach(() => {
  vi.clearAllMocks()
  claim = vi.spyOn(NotificationEventRepository.prototype, 'claim').mockResolvedValue([])
  renewLease = vi.spyOn(NotificationEventRepository.prototype, 'renewLease').mockResolvedValue(true)
  complete = vi.spyOn(NotificationEventRepository.prototype, 'complete').mockResolvedValue(true)
  fail = vi.spyOn(NotificationEventRepository.prototype, 'fail').mockResolvedValue()
  reschedule = vi.spyOn(NotificationEventRepository.prototype, 'reschedule').mockResolvedValue()
  deliver = vi.spyOn(NotificationRecipientsService.prototype, 'deliver').mockResolvedValue(1)
})

describe('NotificationWorker', () => {
  it('claims a batch with a lease and completes each event in one transaction', async () => {
    claim.mockResolvedValue([claimed(), claimed({ id: 'event-2' })])
    deliver.mockResolvedValueOnce(1).mockResolvedValueOnce(0)

    const count = await new NotificationWorker(prisma).runOnce()

    expect(count).toBe(2)
    expect(claim).toHaveBeenCalledWith(20, 60)
    expect(deliver).toHaveBeenCalledWith('event-1', {
      type: NotificationEventType.LISTING_VOTED,
      actorId: 'voter-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: { value: true },
    })
    expect(renewLease).toHaveBeenCalledWith('event-1', 1, 60)
    expect(complete).toHaveBeenNthCalledWith(1, 'event-1', 1, 1)
    expect(complete).toHaveBeenNthCalledWith(2, 'event-2', 1, 0)
    expect(prisma.$transaction).toHaveBeenCalledTimes(2)
  })

  it('reschedules a failed event with backoff', async () => {
    claim.mockResolvedValue([claimed({ attempts: 2 })])
    deliver.mockRejectedValue(new Error('deadlock'))

    await new NotificationWorker(prisma).runOnce()

    expect(complete).not.toHaveBeenCalled()
    expect(reschedule).toHaveBeenCalledWith('event-1', 2, 60, 0, 'deadlock')
    expect(fail).not.toHaveBeenCalled()
  })

  it('marks an event failed after the last attempt', async () => {
    claim.mockResolvedValue([claimed({ attempts: MAX_ATTEMPTS })])
    deliver.mockRejectedValue(new Error('still broken'))

    await new NotificationWorker(prisma).runOnce()

    expect(fail).toHaveBeenCalledWith('event-1', MAX_ATTEMPTS, 'still broken')
    expect(reschedule).not.toHaveBeenCalled()
    expect(logger.error).toHaveBeenCalled()
  })

  it('leaves unknown event types for a newer instance without counting the attempt', async () => {
    claim.mockResolvedValue([claimed({ type: 'FUTURE_EVENT' })])

    await new NotificationWorker(prisma).runOnce()

    expect(deliver).not.toHaveBeenCalled()
    expect(reschedule).toHaveBeenCalledWith('event-1', 1, 60, -1, 'Unknown event type FUTURE_EVENT')
  })

  it('fails events whose params do not match the schema without retrying', async () => {
    claim.mockResolvedValue([claimed({ params: { value: 'yes' } })])

    await new NotificationWorker(prisma).runOnce()

    expect(deliver).not.toHaveBeenCalled()
    expect(fail).toHaveBeenCalledWith('event-1', 1, expect.any(String))
    expect(reschedule).not.toHaveBeenCalled()
  })

  it('skips an event another worker reclaimed after the lease ran out', async () => {
    claim.mockResolvedValue([claimed()])
    renewLease.mockResolvedValue(false)

    await new NotificationWorker(prisma).runOnce()

    expect(deliver).not.toHaveBeenCalled()
    expect(complete).not.toHaveBeenCalled()
    expect(reschedule).not.toHaveBeenCalled()
  })

  it('rolls the delivery back when the claim was lost before completing', async () => {
    claim.mockResolvedValue([claimed()])
    complete.mockResolvedValue(false)

    await new NotificationWorker(prisma).runOnce()

    expect(deliver).toHaveBeenCalled()
    await expect(vi.mocked(prisma.$transaction).mock.results[0]?.value).rejects.toThrow(
      'Lost the claim',
    )
    expect(reschedule).toHaveBeenCalledWith('event-1', 1, 10, 0, expect.stringContaining('Lost'))
  })

  it('delivers broadcasts outside a transaction', async () => {
    claim.mockResolvedValue([
      claimed({
        type: NotificationEventType.RELEASE_PUBLISHED,
        actorId: null,
        subjectType: NotificationSubjectType.RELEASE,
        subjectId: 'release-1',
        params: { versionName: '1.2.0' },
      }),
    ])
    deliver.mockResolvedValue(500)

    await new NotificationWorker(prisma).runOnce()

    expect(prisma.$transaction).not.toHaveBeenCalled()
    expect(complete).toHaveBeenCalledWith('event-1', 1, 500)
  })

  it('backs off 10 s, 1 min, 5 min, 30 min, then 2 h', () => {
    expect([1, 2, 3, 4, 5, 6, 9].map(retryDelaySeconds)).toEqual([
      10, 60, 300, 1800, 7200, 7200, 7200,
    ])
  })
})
