import { describe, expect, it } from 'vitest'
import { NotificationFanoutRepository } from '@/features/notifications/server/recipients/notification-fanout.repository'
import { NotificationEventRepository } from '@/server/notifications/events/notification-event.repository'
import {
  NotificationCategory,
  NotificationEventStatus,
  NotificationEventType,
  NotificationSubjectType,
  NotificationType,
} from '@orm/client'
import { waitUntilBlockedBy } from './locks'
import {
  db,
  worker,
  prefix,
  nextId,
  daysAgo,
  createUsers,
  createHandheldReport,
  ANNOUNCEMENT_PARAMS,
  createClaimedEvent,
  createProcessedEvent,
  holdTransaction,
  setupNotificationDatabase,
} from './notifications.fixtures'

setupNotificationDatabase()

describe('retention', () => {
  async function createExpiredRows() {
    const [alice, bob] = await createUsers('alice', 'bob')
    const oldDone = await createProcessedEvent(NotificationEventStatus.DONE, daysAgo(31))
    const recentDone = await createProcessedEvent(NotificationEventStatus.DONE, daysAgo(29))
    const oldFailed = await createProcessedEvent(NotificationEventStatus.FAILED, daysAgo(91))
    const recentFailed = await createProcessedEvent(NotificationEventStatus.FAILED, daysAgo(89))
    const announcement = {
      userId: bob.id,
      type: NotificationType.FEATURE_ANNOUNCEMENT,
      category: NotificationCategory.SYSTEM,
      params: ANNOUNCEMENT_PARAMS,
    }
    const sevenMonthsAgo = daysAgo(213)
    const oldRead = await db.notification.create({
      data: { ...announcement, isRead: true, lastEventAt: sevenMonthsAgo },
    })
    const oldUnread = await db.notification.create({
      data: { ...announcement, lastEventAt: sevenMonthsAgo },
    })
    const recentRead = await db.notification.create({
      data: { ...announcement, isRead: true, lastEventAt: daysAgo(150) },
    })
    await db.notificationActor.create({ data: { notificationId: oldRead.id, userId: alice.id } })
    return {
      events: { oldDone, recentDone, oldFailed, recentFailed },
      notifications: { oldRead, oldUnread, recentRead },
    }
  }

  async function remaining(rows: Awaited<ReturnType<typeof createExpiredRows>>) {
    const events = await db.notificationEvent.findMany({
      where: { id: { in: Object.values(rows.events).map((row) => row.id) } },
      select: { id: true },
    })
    const notifications = await db.notification.findMany({
      where: { id: { in: Object.values(rows.notifications).map((row) => row.id) } },
      select: { id: true },
    })
    return [...events, ...notifications].map((row) => row.id).sort()
  }

  it('deletes old processed events and old read notifications, and keeps unread ones', async () => {
    const rows = await createExpiredRows()

    expect(await worker.deleteExpired()).toBeGreaterThanOrEqual(3)

    expect(await remaining(rows)).toEqual(
      [
        rows.events.recentDone.id,
        rows.events.recentFailed.id,
        rows.notifications.oldUnread.id,
        rows.notifications.recentRead.id,
      ].sort(),
    )
    expect(
      await db.notificationActor.count({
        where: { notificationId: rows.notifications.oldRead.id },
      }),
    ).toBe(0)
  })

  it('deletes the fan-out claims of deleted reports and FAILED events, and keeps the others', async () => {
    const [author] = await createUsers('author')
    const [pruned, done, failed] = await Promise.all([
      createHandheldReport(author),
      createHandheldReport(author),
      createHandheldReport(author),
    ])
    const doneEvent = await createProcessedEvent(NotificationEventStatus.DONE, new Date())
    const failedEvent = await createProcessedEvent(NotificationEventStatus.FAILED, new Date())
    const claim = (subjectType: NotificationSubjectType, subjectId: string, eventId: string) => ({
      subjectType,
      subjectId,
      eventId,
    })
    await db.notificationSubjectFanout.createMany({
      data: [
        claim(NotificationSubjectType.LISTING, pruned.listing.id, nextId()),
        claim(NotificationSubjectType.LISTING, done.listing.id, doneEvent.id),
        claim(NotificationSubjectType.LISTING, failed.listing.id, failedEvent.id),
        claim(NotificationSubjectType.LISTING, nextId(), doneEvent.id),
        claim(NotificationSubjectType.PC_LISTING, nextId(), doneEvent.id),
      ],
    })
    const reportIds = [pruned, done, failed].map((report) => report.listing.id)

    await worker.deleteExpired()

    expect(
      (
        await db.notificationSubjectFanout.findMany({
          where: { OR: [{ subjectId: { in: reportIds } }, { subjectId: { startsWith: prefix } }] },
          select: { subjectId: true },
        })
      )
        .map((row) => row.subjectId)
        .sort(),
    ).toEqual([pruned.listing.id, done.listing.id].sort())
  })

  it('deletes the claim of a FAILED event in the same pass that prunes the event', async () => {
    const [author] = await createUsers('author')
    const report = await createHandheldReport(author)
    const failed = await createProcessedEvent(NotificationEventStatus.FAILED, daysAgo(91))
    await db.notificationSubjectFanout.create({
      data: {
        subjectType: NotificationSubjectType.LISTING,
        subjectId: report.listing.id,
        eventId: failed.id,
      },
    })

    await worker.deleteExpired()

    expect(await db.notificationEvent.count({ where: { id: failed.id } })).toBe(0)
    expect(
      await db.notificationSubjectFanout.count({ where: { subjectId: report.listing.id } }),
    ).toBe(0)
  })

  it('keeps a claim another event took over while the sweep was deleting it', async () => {
    const [author] = await createUsers('author')
    const report = await createHandheldReport(author)
    const failed = await createProcessedEvent(NotificationEventStatus.FAILED, new Date())
    const takeover = await createClaimedEvent(1)
    const subject = { subjectType: NotificationSubjectType.LISTING, subjectId: report.listing.id }
    await db.notificationSubjectFanout.create({ data: { ...subject, eventId: failed.id } })
    const holder = holdTransaction(async (tx) => {
      expect(
        await new NotificationFanoutRepository(tx).claim(
          subject.subjectType,
          subject.subjectId,
          takeover.id,
        ),
      ).toBe(true)
    })
    const pid = await holder.ready
    // The sweep read the claim while it still belonged to the FAILED event.
    const sweep = new NotificationFanoutRepository(db).deleteStale(1000)
    try {
      await waitUntilBlockedBy(db, pid)
    } finally {
      await holder.release()
    }
    await sweep

    expect(
      await db.notificationSubjectFanout.findUnique({
        where: { subjectType_subjectId: subject },
        select: { eventId: true },
      }),
    ).toEqual({ eventId: takeover.id })
  })

  it('deletes nothing while another worker holds the retention lock', async () => {
    const rows = await createExpiredRows()
    const before = await remaining(rows)

    const locked = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    const holder = db.$transaction(async (tx) => {
      expect(await new NotificationEventRepository(tx).tryLockRetention()).toBe(true)
      locked.resolve()
      await release.promise
    })
    await locked.promise
    try {
      expect(await worker.deleteExpired()).toBe(0)
    } finally {
      release.resolve()
      await holder
    }

    expect(await remaining(rows)).toEqual(before)
  })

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
