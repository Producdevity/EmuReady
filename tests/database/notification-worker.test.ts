import { afterEach, describe, expect, it, vi } from 'vitest'
import { NotificationRecipientsService } from '@/features/notifications/server/recipients/notification-recipients.service'
import {
  MAX_ATTEMPTS,
  NotificationWorker,
  retryDelaySeconds,
} from '@/features/notifications/server/worker/notification.worker'
import { logger } from '@/lib/logger'
import { NotificationEventRepository } from '@/server/notifications/events/notification-event.repository'
import { ms } from '@/utils/time'
import { NotificationEventStatus, NotificationEventType, NotificationType } from '@orm/client'
import {
  claimArgs,
  createHandheldReport,
  createUsers,
  daysAgo,
  db,
  drain,
  notificationsFor,
  prefix,
  setupNotificationDatabase,
  trackActorlessEvent,
  vote,
  worker,
} from './notifications.fixtures'

setupNotificationDatabase()

afterEach(() => {
  vi.restoreAllMocks()
})

async function pendingVote() {
  const [author, voter] = await createUsers('author', 'voter')
  const report = await createHandheldReport(author)
  await vote(voter.id, report.listing.id)
  const event = await db.notificationEvent.findFirstOrThrow({ where: { actorId: voter.id } })
  return { author, voter, report, event }
}

function eventRow(id: string) {
  return db.notificationEvent.findUniqueOrThrow({
    where: { id },
    select: {
      status: true,
      attempts: true,
      lastError: true,
      recipientCount: true,
      availableAt: true,
    },
  })
}

function originalPlan(): NotificationRecipientsService['plan'] {
  return Reflect.get(NotificationRecipientsService.prototype, 'plan')
}

// Runs the planning step as usual, except that the given event's plan fails.
function failPlanFor(eventId: string, error: Error) {
  const plan = originalPlan()
  return vi.spyOn(NotificationRecipientsService.prototype, 'plan').mockImplementation(function (
    this: NotificationRecipientsService,
    id,
    event,
  ) {
    return id === eventId ? Promise.reject(error) : plan.call(this, id, event)
  })
}

function silenceLogger() {
  return vi.spyOn(logger, 'error').mockImplementation(() => undefined)
}

async function createInvalidEvent(createdAt: Date) {
  const event = await db.notificationEvent.create({
    data: { type: NotificationEventType.ANNOUNCEMENT, actorId: null, params: {}, createdAt },
  })
  trackActorlessEvent(event.id)
  return event
}

describe('processing events', () => {
  it('returns how many events it claimed and delivers each of them', async () => {
    await drain()
    const first = await pendingVote()
    const second = await pendingVote()

    const claimed = await worker.runOnce()

    expect(claimed).toBe(2)
    expect(await eventRow(first.event.id)).toMatchObject({
      status: NotificationEventStatus.DONE,
      attempts: 1,
      recipientCount: 1,
    })
    expect(await notificationsFor(second.author.id, NotificationType.LISTING_VOTE_UP)).toHaveLength(
      1,
    )
    expect(await worker.runOnce()).toBe(0)
  })

  it('reschedules a failed event with the backoff of its attempt', async () => {
    await drain()
    const { event, author } = await pendingVote()
    await db.notificationEvent.update({ where: { id: event.id }, data: { attempts: 1 } })
    failPlanFor(event.id, new Error('deadlock'))
    const before = Date.now()

    await worker.runOnce()

    const row = await eventRow(event.id)
    expect(row).toMatchObject({
      status: NotificationEventStatus.PENDING,
      attempts: 2,
      lastError: 'deadlock',
    })
    expect(row.availableAt.getTime()).toBeGreaterThanOrEqual(
      before + retryDelaySeconds(2) * 1000 - 1000,
    )
    expect(await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)).toHaveLength(0)
  })

  it('marks an event failed after its last attempt and logs it once', async () => {
    await drain()
    const { event, author } = await pendingVote()
    await db.notificationEvent.update({
      where: { id: event.id },
      data: { attempts: MAX_ATTEMPTS - 1 },
    })
    failPlanFor(event.id, new Error('still broken'))
    const logged = silenceLogger()

    await worker.runOnce()

    expect(await eventRow(event.id)).toMatchObject({
      status: NotificationEventStatus.FAILED,
      attempts: MAX_ATTEMPTS,
      lastError: 'still broken',
    })
    expect(await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)).toHaveLength(0)
    expect(logged).toHaveBeenCalledTimes(1)
  })

  it('retries recent events whose params it cannot read, and fails them after the deploy window', async () => {
    await drain()
    const recent = await createInvalidEvent(new Date())
    const old = await createInvalidEvent(new Date(Date.now() - ms.hours(7)))
    const logged = silenceLogger()
    const before = Date.now()

    await worker.runOnce()

    const retried = await eventRow(recent.id)
    expect(retried).toMatchObject({ status: NotificationEventStatus.PENDING, attempts: 1 })
    expect(retried.lastError).toContain('Invalid params')
    expect(retried.availableAt.getTime()).toBeGreaterThanOrEqual(
      before + retryDelaySeconds(1) * 1000 - 1000,
    )
    const failed = await eventRow(old.id)
    expect(failed).toMatchObject({ status: NotificationEventStatus.FAILED, attempts: 1 })
    expect(failed.lastError).toContain('Invalid params')
    expect(logged).toHaveBeenCalledTimes(1)
  })

  it('leaves an event to the worker that reclaimed it after its lease ran out', async () => {
    await drain()
    const { event, author } = await pendingVote()
    const events = new NotificationEventRepository(db)
    const plan = originalPlan()
    vi.spyOn(NotificationRecipientsService.prototype, 'plan').mockImplementation(async function (
      this: NotificationRecipientsService,
      id,
      input,
    ) {
      const drafts = await plan.call(this, id, input)
      await db.notificationEvent.update({ where: { id }, data: { lockedUntil: daysAgo(1) } })
      await events.claim(claimArgs())
      return drafts
    })
    silenceLogger()

    await worker.runOnce()

    expect(await eventRow(event.id)).toMatchObject({
      status: NotificationEventStatus.PROCESSING,
      attempts: 2,
      lastError: null,
    })
    expect(await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)).toHaveLength(0)
    expect(await events.complete(event.id, 2, 0)).toBe(true)
  })

  it('keeps going when it cannot record the outcome of one event', async () => {
    await drain()
    const broken = await pendingVote()
    const healthy = await pendingVote()
    failPlanFor(broken.event.id, new Error('deadlock'))
    vi.spyOn(NotificationEventRepository.prototype, 'reschedule').mockRejectedValueOnce(
      new Error('connection reset'),
    )
    const logged = silenceLogger()

    await worker.runOnce()

    expect((await eventRow(broken.event.id)).status).toBe(NotificationEventStatus.PROCESSING)
    expect((await eventRow(healthy.event.id)).status).toBe(NotificationEventStatus.DONE)
    expect(
      await notificationsFor(healthy.author.id, NotificationType.LISTING_VOTE_UP),
    ).toHaveLength(1)
    expect(logged).toHaveBeenCalledWith(
      '[notifications] Failed to record a notification event outcome',
      expect.any(Error),
      { eventId: broken.event.id },
    )
    await new NotificationEventRepository(db).complete(broken.event.id, 1, 0)
  })
})

describe('worker loop', () => {
  it('delivers events on its own after it is started, until it is stopped', async () => {
    await drain()
    const { event, author } = await pendingVote()
    const loop = new NotificationWorker(db)

    loop.start()
    try {
      await vi.waitFor(
        async () => {
          expect((await eventRow(event.id)).status).toBe(NotificationEventStatus.DONE)
        },
        { timeout: 10_000 },
      )
    } finally {
      await loop.stop()
    }

    expect(await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)).toHaveLength(1)
  })

  it('finishes the event in progress when stopped and claims nothing after it', async () => {
    await drain()
    const first = await pendingVote()
    const second = await pendingVote()
    const started = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    const plan = originalPlan()
    let blocked = false
    vi.spyOn(NotificationRecipientsService.prototype, 'plan').mockImplementation(async function (
      this: NotificationRecipientsService,
      id,
      input,
    ) {
      if (!blocked) {
        blocked = true
        started.resolve()
        await release.promise
      }
      return plan.call(this, id, input)
    })
    const loop = new NotificationWorker(db)

    loop.start()
    await started.promise
    const stopped = loop.stop()
    release.resolve()
    await stopped

    const rows = await Promise.all(
      [first, second].map(async (entry) => ({
        id: entry.event.id,
        ...(await eventRow(entry.event.id)),
      })),
    )
    expect(rows.map((row) => row.status).sort()).toEqual([
      NotificationEventStatus.DONE,
      NotificationEventStatus.PROCESSING,
    ])
    const unfinished = rows.find((row) => row.status === NotificationEventStatus.PROCESSING)
    await new NotificationEventRepository(db).complete(unfinished?.id ?? '', 1, 0)
  })
})

describe('retention batches', () => {
  it('keeps deleting full batches of old processed events until none are left', async () => {
    await db.notificationEvent.createMany({
      data: Array.from({ length: 1500 }, () => ({
        type: NotificationEventType.ANNOUNCEMENT,
        actorId: null,
        params: {},
        status: NotificationEventStatus.DONE,
        processedAt: daysAgo(31),
        lastError: prefix,
      })),
    })

    const deleted = await worker.deleteExpired()

    expect(deleted).toBeGreaterThanOrEqual(1500)
    expect(await db.notificationEvent.count({ where: { lastError: prefix } })).toBe(0)
  })
})
