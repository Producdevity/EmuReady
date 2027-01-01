import { describe, expect, it } from 'vitest'
import { NotificationDeliveryRepository } from '@/features/notifications/server/recipients/notification-delivery.repository'
import { NotificationRecipientRepository } from '@/features/notifications/server/recipients/notification-recipient.repository'
import { MAX_ATTEMPTS } from '@/features/notifications/server/worker/notification.worker'
import { NotificationEventRepository } from '@/server/notifications/events/notification-event.repository'
import {
  NotificationCategory,
  NotificationEventStatus,
  NotificationEventType,
  NotificationType,
} from '@orm/client'
import { waitUntilBlockedBy } from './locks'
import {
  db,
  nextId,
  claimArgs,
  daysAgo,
  createUsers,
  createHandheldReport,
  vote,
  ANNOUNCEMENT_PARAMS,
  announcementDraft,
  createClaimedEvent,
  trackActorlessEvent,
  holdTransaction,
  databaseNow,
  setupNotificationDatabase,
} from './notifications.fixtures'

setupNotificationDatabase()

async function pendingVote() {
  const [author, voter] = await createUsers('author', 'voter')
  const report = await createHandheldReport(author)
  await vote(voter.id, report.listing.id)
  return db.notificationEvent.findFirstOrThrow({ where: { actorId: voter.id } })
}

describe('claiming events', () => {
  it('skips rows locked by another worker, reclaims expired leases and fences stale writes', async () => {
    const pending = await pendingVote()
    const events = new NotificationEventRepository(db)

    const locked = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    const holder = db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM notification_events WHERE id = ${pending.id} FOR UPDATE`
      locked.resolve()
      await release.promise
    })
    await locked.promise
    const whileLocked = await events.claim(claimArgs())
    release.resolve()
    await holder
    expect(whileLocked.map((event) => event.id)).not.toContain(pending.id)

    const claimed = await events.claim(claimArgs())
    expect(claimed.map((event) => event.id)).toContain(pending.id)
    expect((await events.claim(claimArgs())).map((event) => event.id)).not.toContain(pending.id)

    await db.notificationEvent.update({
      where: { id: pending.id },
      data: { lockedUntil: daysAgo(1) },
    })
    const reclaimed = await events.claim(claimArgs())
    expect(reclaimed.find((event) => event.id === pending.id)?.attempts).toBe(2)

    // The first claim (attempts 1) lost the event: its writes change nothing.
    expect(await events.renewLease(pending.id, 1, 60)).toBe(false)
    expect(await events.complete(pending.id, 1, 0)).toBe(false)
    expect(await events.reschedule(pending.id, 1, 0, 'stale')).toBe(false)
    expect(await events.fail(pending.id, 1, 'stale')).toBe(false)
    expect(
      await db.notificationEvent.findUniqueOrThrow({
        where: { id: pending.id },
        select: { status: true, lastError: true },
      }),
    ).toEqual({ status: NotificationEventStatus.PROCESSING, lastError: null })

    expect(await events.renewLease(pending.id, 2, 60)).toBe(true)
    expect(await events.complete(pending.id, 2, 0)).toBe(true)
    expect(await events.reschedule(pending.id, 2, 0, 'late')).toBe(false)
    expect(
      (await db.notificationEvent.findUniqueOrThrow({ where: { id: pending.id } })).status,
    ).toBe(NotificationEventStatus.DONE)
  })

  it('claims an event that is due at this very moment', async () => {
    const event = await pendingVote()
    // now() stays the same within a transaction, and about half of them round it up when storing it.
    for (let round = 0; round < 20; round += 1) {
      const claimed = await db.$transaction(async (tx) => {
        await tx.$executeRaw`
          UPDATE notification_events
          SET status = 'PENDING', attempts = 0, available_at = now()
          WHERE id = ${event.id}`
        return new NotificationEventRepository(tx).claim(claimArgs())
      })
      expect(claimed.map(({ id }) => id)).toContain(event.id)
    }
  })

  it('claims a rescheduled event only once it is due again', async () => {
    const pending = await pendingVote()
    const events = new NotificationEventRepository(db)
    const [claimed] = (await events.claim(claimArgs())).filter((event) => event.id === pending.id)
    expect(claimed?.attempts).toBe(1)

    const before = await databaseNow()
    expect(await events.reschedule(pending.id, 1, 300, 'timeout')).toBe(true)
    const rescheduled = await db.notificationEvent.findUniqueOrThrow({ where: { id: pending.id } })
    expect(rescheduled).toMatchObject({
      status: NotificationEventStatus.PENDING,
      lockedUntil: null,
      lastError: 'timeout',
      attempts: 1,
    })
    expect(rescheduled.availableAt.getTime()).toBeGreaterThanOrEqual(before + 299_000)
    expect((await events.claim(claimArgs())).map((event) => event.id)).not.toContain(pending.id)

    await db.notificationEvent.update({
      where: { id: pending.id },
      data: { availableAt: daysAgo(1) },
    })
    const due = (await events.claim(claimArgs())).find((event) => event.id === pending.id)
    expect(due?.attempts).toBe(2)
    expect(await events.complete(pending.id, 2, 0)).toBe(true)
  })

  it('only claims event types this build knows', async () => {
    const pending = await pendingVote()
    const events = new NotificationEventRepository(db)

    const skipped = await events.claim(claimArgs([NotificationEventType.ANNOUNCEMENT]))
    expect(skipped.map((event) => event.id)).not.toContain(pending.id)

    const claimed = (await events.claim(claimArgs())).find((event) => event.id === pending.id)
    expect(claimed?.attempts).toBe(1)
    expect(await events.complete(pending.id, 1, 0)).toBe(true)
  })

  it('fails an event whose lease expired on its last attempt instead of retrying it', async () => {
    const event = await db.notificationEvent.create({
      data: {
        type: NotificationEventType.ANNOUNCEMENT,
        actorId: null,
        params: {},
        status: NotificationEventStatus.PROCESSING,
        attempts: MAX_ATTEMPTS,
        lockedUntil: daysAgo(1),
      },
    })
    trackActorlessEvent(event.id)

    const claimed = await new NotificationEventRepository(db).claim(claimArgs())

    expect(claimed.map((candidate) => candidate.id)).not.toContain(event.id)
    expect(
      await db.notificationEvent.findUniqueOrThrow({
        where: { id: event.id },
        select: { status: true, lockedUntil: true, lastError: true, attempts: true },
      }),
    ).toEqual({
      status: NotificationEventStatus.FAILED,
      lockedUntil: null,
      lastError: 'The lease expired during the last attempt',
      attempts: MAX_ATTEMPTS,
    })
  })
})

describe('delivering under a claim', () => {
  it('writes nothing for a claim that is no longer held', async () => {
    const [alice] = await createUsers('alice')
    const event = await createClaimedEvent(2)

    expect(
      await new NotificationRecipientRepository(db).insert(
        announcementDraft(event.id, [alice.id]),
        1,
      ),
    ).toBe(0)
    expect(await db.notification.count({ where: { userId: alice.id } })).toBe(0)
    expect(await new NotificationDeliveryRepository(db).countForEvent(event.id)).toBe(0)
  })

  it('keeps an event from being reclaimed while a statement of its claim is still writing', async () => {
    const [alice] = await createUsers('alice')
    const event = await createClaimedEvent(1)
    await db.notificationEvent.update({
      where: { id: event.id },
      data: { lockedUntil: daysAgo(1) },
    })
    const groupKey = nextId()
    const unread = await db.notification.create({
      data: {
        userId: alice.id,
        type: NotificationType.FEATURE_ANNOUNCEMENT,
        category: NotificationCategory.SYSTEM,
        groupKey,
        params: ANNOUNCEMENT_PARAMS,
      },
    })
    // Holds alice's unread row, so the delivery statement waits after it took the event.
    const holder = holdTransaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM notifications WHERE id = ${unread.id} FOR UPDATE`
    })
    const pid = await holder.ready
    const delivery = new NotificationRecipientRepository(db).insert(
      { ...announcementDraft(event.id, [alice.id]), groupKey },
      1,
    )
    try {
      await waitUntilBlockedBy(db, pid)
      const reclaimed = await new NotificationEventRepository(db).claim(
        claimArgs([NotificationEventType.ANNOUNCEMENT]),
      )
      expect(reclaimed.map((claimed) => claimed.id)).not.toContain(event.id)
    } finally {
      await holder.release()
    }

    expect(await delivery).toBe(1)
    expect(
      (await db.notificationEvent.findUniqueOrThrow({ where: { id: event.id } })).attempts,
    ).toBe(1)
  })

  it('stops a chunked delivery once another worker reclaimed the event', async () => {
    const [author, ...followers] = await createUsers('author', 'a', 'b', 'c', 'd')
    const report = await createHandheldReport(author)
    await db.gameFollow.createMany({
      data: followers.map((user) => ({ userId: user.id, gameId: report.game.id })),
    })
    const event = await createClaimedEvent(1)
    const draft = {
      ...announcementDraft(event.id, []),
      audience: { kind: 'game_followers', targetId: report.game.id },
    } as const
    let chunks = 0
    // After the first chunk, another worker reclaims the event as attempt 2.
    const beforeChunk = async () => {
      chunks += 1
      if (chunks === 2) {
        await db.notificationEvent.update({ where: { id: event.id }, data: { attempts: 2 } })
      }
    }

    expect(
      await new NotificationRecipientRepository(db).insertInChunks(draft, 1, 2, beforeChunk),
    ).toBe(2)
    expect(chunks).toBe(2)
    expect(
      await db.notification.count({ where: { userId: { in: followers.map((user) => user.id) } } }),
    ).toBe(2)
    expect(await new NotificationDeliveryRepository(db).countForEvent(event.id)).toBe(2)
  })
})
