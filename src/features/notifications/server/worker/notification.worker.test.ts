import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest'
import { logger } from '@/lib/logger'
import {
  type ClaimedNotificationEvent,
  NotificationEventRepository,
} from '@/server/notifications/events/notification-event.repository'
import { ms } from '@/utils/time'
import {
  NotificationEventStatus,
  NotificationEventType,
  NotificationSubjectType,
  NotificationType,
  type PrismaClient,
} from '@orm/client'
import {
  CLAIM_LANES,
  MAX_ATTEMPTS,
  NotificationWorker,
  PARAMS_SKEW_MAX_AGE_MS,
  retryDelaySeconds,
  startNotificationWorker,
} from './notification.worker'
import { NotificationInboxRepository } from '../inbox/notification-inbox.repository'
import { NotificationDeliveryRepository } from '../recipients/notification-delivery.repository'
import { NotificationFanoutRepository } from '../recipients/notification-fanout.repository'
import {
  type NotificationDraft,
  NotificationRecipientRepository,
} from '../recipients/notification-recipient.repository'
import { NotificationRecipientsService } from '../recipients/notification-recipients.service'

vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn() } }))

// Records the client each repository was built with, so a test can tell the transaction client
// from the root client.
const clientOf = vi.hoisted(() => new Map<unknown, unknown>())
vi.mock('@/server/notifications/events/notification-event.repository', async (importOriginal) => {
  const actual = await importOriginal<{
    NotificationEventRepository: typeof NotificationEventRepository
  }>()
  class RecordingEventRepository extends actual.NotificationEventRepository {
    constructor(...args: ConstructorParameters<typeof actual.NotificationEventRepository>) {
      super(...args)
      clientOf.set(this, args[0])
    }
  }
  return { ...actual, NotificationEventRepository: RecordingEventRepository }
})
vi.mock('../recipients/notification-recipient.repository', async (importOriginal) => {
  const actual = await importOriginal<{
    NotificationRecipientRepository: typeof NotificationRecipientRepository
  }>()
  class RecordingRecipientRepository extends actual.NotificationRecipientRepository {
    constructor(...args: ConstructorParameters<typeof actual.NotificationRecipientRepository>) {
      super(...args)
      clientOf.set(this, args[0])
    }
  }
  return { ...actual, NotificationRecipientRepository: RecordingRecipientRepository }
})
vi.mock('../recipients/notification-delivery.repository', async (importOriginal) => {
  const actual = await importOriginal<{
    NotificationDeliveryRepository: typeof NotificationDeliveryRepository
  }>()
  class RecordingDeliveryRepository extends actual.NotificationDeliveryRepository {
    constructor(...args: ConstructorParameters<typeof actual.NotificationDeliveryRepository>) {
      super(...args)
      clientOf.set(this, args[0])
    }
  }
  return { ...actual, NotificationDeliveryRepository: RecordingDeliveryRepository }
})

function clientsOf(spy: MockInstance): unknown[] {
  return spy.mock.contexts.map((context) => clientOf.get(context))
}

const NOW = new Date('2026-12-08T12:00:00Z').getTime()
function now() {
  return NOW
}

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
    createdAt: new Date(NOW - ms.minutes(1)),
    ...overrides,
  }
}

const authorDraft: NotificationDraft = {
  eventId: 'event-1',
  audience: { kind: 'users', userIds: ['author-1'] },
  type: NotificationType.LISTING_VOTE_UP,
  groupKey: 'listing-vote-up:LISTING:listing-1',
  params: { kind: 'abuseReports' },
  actorId: 'voter-1',
  applyBanFilter: true,
  applyBlockFilter: true,
  skipBannedActor: true,
  mutedListingId: 'listing-1',
  mutedPcListingId: null,
}
const followersDraft: NotificationDraft = {
  ...authorDraft,
  audience: { kind: 'game_followers', targetId: 'game-1' },
  type: NotificationType.FOLLOWED_GAME_NEW_LISTING,
  groupKey: 'new-reports:game:game-1:handheld',
}

let claim: MockInstance<NotificationEventRepository['claim']>
let tryLockRetention: MockInstance<NotificationEventRepository['tryLockRetention']>
let renewLease: MockInstance<NotificationEventRepository['renewLease']>
let complete: MockInstance<NotificationEventRepository['complete']>
let fail: MockInstance<NotificationEventRepository['fail']>
let reschedule: MockInstance<NotificationEventRepository['reschedule']>
let deleteProcessed: MockInstance<NotificationEventRepository['deleteProcessed']>
let plan: MockInstance<NotificationRecipientsService['plan']>
let insert: MockInstance<NotificationRecipientRepository['insert']>
let insertInChunks: MockInstance<NotificationRecipientRepository['insertInChunks']>
let countForEvent: MockInstance<NotificationDeliveryRepository['countForEvent']>
let clear: MockInstance<NotificationDeliveryRepository['clear']>
let deleteRead: MockInstance<NotificationInboxRepository['deleteRead']>
let deleteStaleFanouts: MockInstance<NotificationFanoutRepository['deleteStale']>

beforeEach(() => {
  vi.clearAllMocks()
  claim = vi.spyOn(NotificationEventRepository.prototype, 'claim').mockResolvedValue([])
  renewLease = vi.spyOn(NotificationEventRepository.prototype, 'renewLease').mockResolvedValue(true)
  complete = vi.spyOn(NotificationEventRepository.prototype, 'complete').mockResolvedValue(true)
  fail = vi.spyOn(NotificationEventRepository.prototype, 'fail').mockResolvedValue(true)
  reschedule = vi.spyOn(NotificationEventRepository.prototype, 'reschedule').mockResolvedValue(true)
  deleteProcessed = vi
    .spyOn(NotificationEventRepository.prototype, 'deleteProcessed')
    .mockResolvedValue(0)
  plan = vi.spyOn(NotificationRecipientsService.prototype, 'plan').mockResolvedValue([authorDraft])
  insert = vi.spyOn(NotificationRecipientRepository.prototype, 'insert').mockResolvedValue(1)
  insertInChunks = vi
    .spyOn(NotificationRecipientRepository.prototype, 'insertInChunks')
    .mockResolvedValue(1)
  countForEvent = vi
    .spyOn(NotificationDeliveryRepository.prototype, 'countForEvent')
    .mockResolvedValue(1)
  clear = vi.spyOn(NotificationDeliveryRepository.prototype, 'clear').mockResolvedValue(1)
  deleteRead = vi.spyOn(NotificationInboxRepository.prototype, 'deleteRead').mockResolvedValue(0)
  deleteStaleFanouts = vi
    .spyOn(NotificationFanoutRepository.prototype, 'deleteStale')
    .mockResolvedValue(0)
  tryLockRetention = vi
    .spyOn(NotificationEventRepository.prototype, 'tryLockRetention')
    .mockResolvedValue(true)
})

// The standard lane claims the events; the bulk lane claims nothing unless given its own.
function claimReturns(
  events: ClaimedNotificationEvent[],
  bulkEvents: ClaimedNotificationEvent[] = [],
) {
  claim.mockImplementation(async (input) =>
    input.knownTypes === CLAIM_LANES.bulk ? bulkEvents : events,
  )
}

describe('NotificationWorker.runOnce', () => {
  it('claims only the event types this build knows and completes each event in one transaction', async () => {
    claimReturns([claimed(), claimed({ id: 'event-2' })])
    countForEvent.mockResolvedValueOnce(1).mockResolvedValueOnce(0)

    const count = await new NotificationWorker(prisma, now).runOnce()

    expect(count).toBe(2)
    expect(claim.mock.calls).toEqual([
      [
        {
          limit: 20,
          leaseSeconds: 60,
          knownTypes: [
            NotificationEventType.LISTING_COMMENTED,
            NotificationEventType.COMMENT_REPLIED,
            NotificationEventType.LISTING_VOTED,
            NotificationEventType.COMMENT_VOTED,
            NotificationEventType.LISTING_APPROVED,
            NotificationEventType.LISTING_PUBLISHED,
            NotificationEventType.LISTING_REJECTED,
            NotificationEventType.LISTING_DEVELOPER_VERIFIED,
            NotificationEventType.ABUSE_REPORT_CREATED,
            NotificationEventType.ABUSE_REPORT_RESOLVED,
            NotificationEventType.USER_ROLE_CHANGED,
            NotificationEventType.USER_BANNED,
            NotificationEventType.USER_UNBANNED,
            NotificationEventType.GAME_SUBMISSION_REVIEWED,
          ],
          maxAttempts: MAX_ATTEMPTS,
        },
      ],
      [
        {
          limit: 20,
          leaseSeconds: 60,
          knownTypes: [NotificationEventType.RELEASE_PUBLISHED, NotificationEventType.ANNOUNCEMENT],
          maxAttempts: MAX_ATTEMPTS,
        },
      ],
    ])
    expect(plan).toHaveBeenCalledWith('event-1', {
      type: NotificationEventType.LISTING_VOTED,
      actorId: 'voter-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: { value: true },
    })
    expect(renewLease).toHaveBeenCalledWith('event-1', 1, 60)
    expect(insert).toHaveBeenCalledWith(authorDraft, 1)
    expect(insertInChunks).not.toHaveBeenCalled()
    expect(complete).toHaveBeenNthCalledWith(1, 'event-1', 1, 1)
    expect(complete).toHaveBeenNthCalledWith(2, 'event-2', 1, 0)
    expect(prisma.$transaction).toHaveBeenCalledTimes(2)
    expect(clientsOf(insert)).toEqual([tx, tx])
    expect(clientsOf(countForEvent)).toEqual([tx, tx])
    expect(clientsOf(complete)).toEqual([tx, tx])
    expect(clientsOf(clear)).toEqual([prisma, prisma])
    expect(clear).toHaveBeenCalledWith('event-1', 5000)
  })

  it('reschedules a failed event with backoff', async () => {
    claimReturns([claimed({ attempts: 2 })])
    plan.mockRejectedValue(new Error('deadlock'))

    await new NotificationWorker(prisma, now).runOnce()

    expect(complete).not.toHaveBeenCalled()
    expect(reschedule).toHaveBeenCalledWith('event-1', 2, 60, 'deadlock')
    expect(fail).not.toHaveBeenCalled()
  })

  it('marks an event failed after the last attempt', async () => {
    claimReturns([claimed({ attempts: MAX_ATTEMPTS })])
    plan.mockRejectedValue(new Error('still broken'))

    await new NotificationWorker(prisma, now).runOnce()

    expect(fail).toHaveBeenCalledWith('event-1', MAX_ATTEMPTS, 'still broken')
    expect(reschedule).not.toHaveBeenCalled()
    expect(logger.error).toHaveBeenCalledWith(
      '[notifications] Notification event failed',
      expect.any(Error),
      { eventId: 'event-1' },
    )
  })

  it('does not log a failure when another worker already owns the event', async () => {
    claimReturns([claimed({ attempts: MAX_ATTEMPTS })])
    plan.mockRejectedValue(new Error('still broken'))
    fail.mockResolvedValue(false)

    await new NotificationWorker(prisma, now).runOnce()

    expect(fail).toHaveBeenCalled()
    expect(logger.error).not.toHaveBeenCalled()
  })

  it('retries recent events whose params this build cannot parse, as a newer build may own them', async () => {
    claimReturns([claimed({ params: { value: 'yes' }, attempts: 3 })])

    await new NotificationWorker(prisma, now).runOnce()

    expect(plan).not.toHaveBeenCalled()
    expect(reschedule).toHaveBeenCalledWith(
      'event-1',
      3,
      retryDelaySeconds(3),
      expect.stringContaining('Invalid params'),
    )
    expect(fail).not.toHaveBeenCalled()
  })

  it('fails events with unparseable params once they are older than the deploy window', async () => {
    claimReturns([
      claimed({
        params: { value: 'yes' },
        createdAt: new Date(NOW - PARAMS_SKEW_MAX_AGE_MS),
      }),
    ])

    await new NotificationWorker(prisma, now).runOnce()

    expect(plan).not.toHaveBeenCalled()
    expect(fail).toHaveBeenCalledWith('event-1', 1, expect.stringContaining('Invalid params'))
    expect(reschedule).not.toHaveBeenCalled()
    expect(logger.error).toHaveBeenCalledWith(
      '[notifications] Notification event has invalid params',
      expect.anything(),
      { eventId: 'event-1' },
    )
  })

  it('skips an event another worker reclaimed after the lease ran out', async () => {
    claimReturns([claimed()])
    renewLease.mockResolvedValue(false)

    await new NotificationWorker(prisma, now).runOnce()

    expect(plan).not.toHaveBeenCalled()
    expect(complete).not.toHaveBeenCalled()
    expect(reschedule).not.toHaveBeenCalled()
  })

  it('reschedules the event when its claim was lost before completing', async () => {
    claimReturns([claimed()])
    complete.mockResolvedValue(false)

    await new NotificationWorker(prisma, now).runOnce()

    expect(plan).toHaveBeenCalled()
    expect(clear).not.toHaveBeenCalled()
    await expect(vi.mocked(prisma.$transaction).mock.results[0]?.value).rejects.toThrow(
      'Lost the claim',
    )
    expect(reschedule).toHaveBeenCalledWith('event-1', 1, 10, expect.stringContaining('Lost'))
  })

  it('continues the batch when recording an outcome throws', async () => {
    claimReturns([claimed(), claimed({ id: 'event-2' })])
    plan.mockRejectedValueOnce(new Error('deadlock'))
    reschedule.mockRejectedValueOnce(new Error('connection reset'))

    await new NotificationWorker(prisma, now).runOnce()

    expect(logger.error).toHaveBeenCalledWith(
      '[notifications] Failed to record a notification event outcome',
      expect.any(Error),
      { eventId: 'event-1' },
    )
    expect(complete).toHaveBeenCalledWith('event-2', 1, 1)
  })

  it('writes query-defined audiences in chunks outside a transaction', async () => {
    claimReturns([
      claimed({
        type: NotificationEventType.RELEASE_PUBLISHED,
        actorId: null,
        subjectType: NotificationSubjectType.RELEASE,
        subjectId: 'release-1',
        params: { versionName: '1.2.0' },
      }),
    ])
    plan.mockResolvedValue([{ ...followersDraft, audience: { kind: 'entitled' } }])
    countForEvent.mockResolvedValue(1200)

    await new NotificationWorker(prisma, now).runOnce()

    expect(prisma.$transaction).not.toHaveBeenCalled()
    expect(insertInChunks).toHaveBeenCalledWith(
      expect.objectContaining({ audience: { kind: 'entitled' } }),
      1,
      1000,
      expect.any(Function),
    )
    expect(complete).toHaveBeenCalledWith('event-1', 1, 1200)
    expect(clientsOf(insertInChunks)).toEqual([prisma])
    expect(clientsOf(complete)).toEqual([prisma])
    expect(clear).toHaveBeenCalledWith('event-1', 5000)
  })

  it('writes explicit users in a transaction, then query-defined audiences in chunks', async () => {
    claimReturns([claimed()])
    plan.mockResolvedValue([authorDraft, followersDraft])
    countForEvent.mockResolvedValue(40_001)

    await new NotificationWorker(prisma, now).runOnce()

    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(insert).toHaveBeenCalledWith(authorDraft, 1)
    expect(insert).toHaveBeenCalledTimes(1)
    expect(insertInChunks).toHaveBeenCalledWith(followersDraft, 1, 1000, expect.any(Function))
    expect(insert.mock.invocationCallOrder[0]).toBeLessThan(
      insertInChunks.mock.invocationCallOrder[0] ?? 0,
    )
    expect(complete).toHaveBeenCalledTimes(1)
    expect(complete).toHaveBeenCalledWith('event-1', 1, 40_001)
  })

  it('renews the lease before each chunk and stops when the claim is lost', async () => {
    claimReturns([claimed()])
    plan.mockResolvedValue([followersDraft])
    insertInChunks.mockImplementation(async (_draft, _attempts, _size, beforeChunk) => {
      await beforeChunk()
      return 1
    })
    renewLease.mockResolvedValueOnce(true).mockResolvedValueOnce(false)

    await new NotificationWorker(prisma, now).runOnce()

    expect(complete).not.toHaveBeenCalled()
    expect(clear).not.toHaveBeenCalled()
    expect(reschedule).toHaveBeenCalledWith('event-1', 1, 10, expect.stringContaining('Lost'))
  })

  it('leaves the delivery records when another worker completed the event', async () => {
    claimReturns([claimed()])
    plan.mockResolvedValue([followersDraft])
    complete.mockResolvedValue(false)

    await new NotificationWorker(prisma, now).runOnce()

    expect(clear).not.toHaveBeenCalled()
    expect(reschedule).not.toHaveBeenCalled()
  })

  it('keeps a completed event completed when clearing its delivery records fails', async () => {
    claimReturns([claimed()])
    clear.mockRejectedValue(new Error('connection reset'))

    await new NotificationWorker(prisma, now).runOnce()

    expect(complete).toHaveBeenCalledWith('event-1', 1, 1)
    expect(reschedule).not.toHaveBeenCalled()
    expect(fail).not.toHaveBeenCalled()
    expect(logger.error).toHaveBeenCalledWith(
      '[notifications] Failed to clear notification deliveries',
      expect.any(Error),
      { eventId: 'event-1' },
    )
  })
})

describe('NotificationWorker.deleteExpired', () => {
  it('deletes stale claims, then processed events and old read notifications, in batches until a batch comes back short', async () => {
    deleteProcessed.mockResolvedValueOnce(1000).mockResolvedValueOnce(400).mockResolvedValueOnce(7)
    deleteRead.mockResolvedValueOnce(5000).mockResolvedValueOnce(3)
    deleteStaleFanouts.mockResolvedValueOnce(1000).mockResolvedValueOnce(2)

    const deleted = await new NotificationWorker(prisma, now).deleteExpired()

    expect(deleted).toBe(1407 + 5003 + 1002)
    expect(deleteProcessed.mock.calls).toEqual([
      [NotificationEventStatus.DONE, 30, 1000],
      [NotificationEventStatus.DONE, 30, 1000],
      [NotificationEventStatus.FAILED, 90, 1000],
    ])
    expect(deleteRead.mock.calls).toEqual([
      [6, 5000],
      [6, 5000],
    ])
    expect(deleteStaleFanouts.mock.calls).toEqual([[1000], [1000]])
    expect(deleteStaleFanouts.mock.invocationCallOrder[1]).toBeLessThan(
      deleteProcessed.mock.invocationCallOrder[0] ?? 0,
    )
    expect(tryLockRetention).toHaveBeenCalledTimes(7)
  })

  it('ends the pass when another worker holds the retention lock', async () => {
    deleteStaleFanouts.mockResolvedValueOnce(1000)
    tryLockRetention.mockResolvedValueOnce(true).mockResolvedValueOnce(false)

    expect(await new NotificationWorker(prisma, now).deleteExpired()).toBe(1000)
    expect(deleteStaleFanouts).toHaveBeenCalledTimes(1)
    expect(deleteProcessed).not.toHaveBeenCalled()
    expect(deleteRead).not.toHaveBeenCalled()
  })
})

describe('NotificationWorker lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('backs off after a claim error and logs once per failure streak', async () => {
    claim.mockRejectedValue(new Error('database unreachable'))
    const worker = new NotificationWorker(prisma, now)

    worker.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(claim).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(ms.seconds(3))
    expect(claim).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(ms.seconds(1))
    expect(claim).toHaveBeenCalledTimes(4)

    await vi.advanceTimersByTimeAsync(ms.seconds(8))
    expect(claim).toHaveBeenCalledTimes(6)
    // One log per lane and failure streak.
    expect(
      vi
        .mocked(logger.error)
        .mock.calls.filter(
          ([message]) => message === '[notifications] Failed to claim notification events',
        ),
    ).toHaveLength(2)

    await worker.stop()
  })

  it('runs retention once an hour, starting an hour after the start', async () => {
    const worker = new NotificationWorker(prisma, now)

    worker.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(deleteProcessed).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(ms.minutes(59))
    expect(deleteProcessed).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(ms.minutes(1))
    expect(deleteProcessed).toHaveBeenCalledTimes(2)
    expect(deleteRead).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(ms.hours(1))
    expect(deleteProcessed).toHaveBeenCalledTimes(4)
    expect(deleteRead).toHaveBeenCalledTimes(2)

    await worker.stop()
  })

  it('keeps claiming in the standard lane while a bulk event is in progress', async () => {
    let release: () => void = () => {}
    const announcement = claimed({
      id: 'announcement-1',
      type: NotificationEventType.ANNOUNCEMENT,
      actorId: 'admin-1',
      subjectType: null,
      subjectId: null,
      params: {
        notificationType: NotificationType.FEATURE_ANNOUNCEMENT,
        title: 'Hello',
        message: 'World',
        actionUrl: null,
      },
    })
    claimReturns([claimed()], [announcement])
    plan.mockImplementation(async (eventId) => {
      if (eventId !== 'announcement-1') return [authorDraft]
      await new Promise<void>((resolve) => {
        release = resolve
      })
      return [authorDraft]
    })
    const worker = new NotificationWorker(prisma, now)

    worker.start()
    await vi.advanceTimersByTimeAsync(0)
    claimReturns([claimed({ id: 'event-2' })], [])
    await vi.advanceTimersByTimeAsync(ms.seconds(2))

    expect(complete.mock.calls.map(([id]) => id)).toEqual(['event-1', 'event-2'])
    release()
    const stopped = worker.stop()
    await vi.advanceTimersByTimeAsync(0)
    await stopped
    expect(complete).toHaveBeenCalledWith('announcement-1', 1, 1)
  })

  it('stops claiming once stopped and finishes the event in progress first', async () => {
    let release: () => void = () => {}
    claimReturns([claimed(), claimed({ id: 'event-2' })])
    plan.mockImplementationOnce(
      () =>
        new Promise<NotificationDraft[]>((resolve) => {
          release = () => resolve([authorDraft])
        }),
    )
    const worker = new NotificationWorker(prisma, now)

    worker.start()
    await vi.advanceTimersByTimeAsync(0)
    const stopped = worker.stop()
    release()
    await stopped

    expect(complete).toHaveBeenCalledTimes(1)
    expect(complete).toHaveBeenCalledWith('event-1', 1, 1)
    await vi.advanceTimersByTimeAsync(ms.minutes(1))
    expect(claim).toHaveBeenCalledTimes(2)
  })
})

describe('retryDelaySeconds', () => {
  it('backs off 10 s, 1 min, 5 min, 30 min, then 2 h', () => {
    expect([1, 2, 3, 4, 5, 6, 9].map(retryDelaySeconds)).toEqual([
      10, 60, 300, 1800, 7200, 7200, 7200,
    ])
  })
})

describe('startNotificationWorker', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('does not start when NOTIFICATIONS_WORKER is off', () => {
    vi.stubEnv('NOTIFICATIONS_WORKER', 'off')

    expect(startNotificationWorker(prisma)).toBe(false)
    expect(claim).not.toHaveBeenCalled()
  })
})
