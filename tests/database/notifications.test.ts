import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { NotificationInboxService } from '@/features/notifications/server/inbox/notification-inbox.service'
import { NotificationDeliveryRepository } from '@/features/notifications/server/recipients/notification-delivery.repository'
import {
  type NotificationDraft,
  NotificationRecipientRepository,
} from '@/features/notifications/server/recipients/notification-recipient.repository'
import {
  MAX_ATTEMPTS,
  NotificationWorker,
} from '@/features/notifications/server/worker/notification.worker'
import { recordCommentCreated } from '@/server/notifications/events/comment-events'
import { NotificationEventRepository } from '@/server/notifications/events/notification-event.repository'
import {
  recordReportDecision,
  recordReportVoted,
} from '@/server/notifications/events/report-events'
import { createPrismaClient } from '@/server/prisma-client'
import {
  ApprovalStatus,
  NotificationCategory,
  NotificationEventStatus,
  NotificationEventType,
  NotificationType,
} from '@orm/client'

const databaseUrl = new URL(process.env.DATABASE_URL ?? '')
if (
  !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
  databaseUrl.pathname !== '/emuready_test'
) {
  throw new Error('Database tests require the disposable localhost emuready_test database')
}

const db = createPrismaClient()
const worker = new NotificationWorker(db)
const inbox = new NotificationInboxService(db)
const prefix = `notifications-${randomUUID()}`
const ALL_EVENT_TYPES = Object.values(NotificationEventType)

function claimArgs(knownTypes: NotificationEventType[] = ALL_EVENT_TYPES) {
  return { limit: 20, leaseSeconds: 60, knownTypes, maxAttempts: MAX_ATTEMPTS }
}

function daysAgo(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
}

async function createUser(name: string) {
  return db.user.create({
    data: { clerkId: `${prefix}-${name}`, email: `${prefix}-${name}@example.invalid`, name },
  })
}

async function createFixtures() {
  const [author, alice, bob, carol, dave, blocked, banned] = await Promise.all(
    ['author', 'alice', 'bob', 'carol', 'dave', 'blocked', 'banned'].map(createUser),
  )
  const system = await db.system.create({ data: { name: prefix } })
  const brand = await db.deviceBrand.create({ data: { name: `${prefix}-brand` } })
  const device = await db.device.create({ data: { brandId: brand.id, modelName: 'Pocket 5' } })
  const game = await db.game.create({ data: { title: 'Metroid Prime', systemId: system.id } })
  const emulator = await db.emulator.create({ data: { name: `${prefix}-Dolphin` } })
  const performance = await db.performanceScale.create({ data: { label: prefix, rank: 1 } })
  const listing = await db.listing.create({
    data: {
      gameId: game.id,
      deviceId: device.id,
      emulatorId: emulator.id,
      performanceId: performance.id,
      authorId: author.id,
    },
  })
  await db.userBlock.create({ data: { blockerId: author.id, blockedId: blocked.id } })
  await db.userBan.create({ data: { userId: banned.id, reason: 'test' } })
  return {
    users: { author, alice, bob, carol, dave, blocked, banned },
    system,
    brand,
    device,
    game,
    emulator,
    performance,
    listing,
  }
}

let fixtures: Awaited<ReturnType<typeof createFixtures>>
const actorlessEventIds: string[] = []
const extraListingIds: string[] = []

async function drain() {
  while ((await worker.runOnce()) > 0) {
    // Keep claiming until the queue is empty.
  }
}

async function vote(userId: string, value = true) {
  await db.$transaction((tx) =>
    recordReportVoted(tx, {
      listingId: fixtures.listing.id,
      listingType: 'handheld',
      userId,
      action: 'created',
      value,
    }),
  )
}

async function notificationsFor(userId: string, type: NotificationType) {
  return db.notification.findMany({ where: { userId, type }, orderBy: { createdAt: 'asc' } })
}

async function authorNotifications(type: NotificationType) {
  return notificationsFor(fixtures.users.author.id, type)
}

// Newest actor first, as the inbox renders them.
async function actorIds(notificationId: string | undefined) {
  const actors = await db.notificationActor.findMany({
    where: { notificationId },
    orderBy: { createdAt: 'desc' },
    select: { userId: true },
  })
  return actors.map((actor) => actor.userId)
}

async function createApprovedListing() {
  const listing = await db.listing.create({
    data: {
      gameId: fixtures.game.id,
      deviceId: fixtures.device.id,
      emulatorId: fixtures.emulator.id,
      performanceId: fixtures.performance.id,
      authorId: fixtures.users.author.id,
      status: ApprovalStatus.APPROVED,
    },
  })
  extraListingIds.push(listing.id)
  return listing
}

async function approve(listingId: string) {
  await db.$transaction((tx) =>
    recordReportDecision(tx, {
      reportType: 'handheld',
      reportId: listingId,
      actorId: fixtures.users.carol.id,
      status: ApprovalStatus.APPROVED,
      reason: null,
    }),
  )
}

function announcementDraft(eventId: string, userIds: string[]): NotificationDraft {
  return {
    eventId,
    audience: { kind: 'users', userIds },
    type: NotificationType.FEATURE_ANNOUNCEMENT,
    groupKey: null,
    params: { kind: 'announcement', title: 'Hello', message: 'World', actionUrl: null },
    actorId: null,
    applyBanFilter: true,
    applyBlockFilter: false,
    skipBannedActor: false,
    mutedListingId: null,
    mutedPcListingId: null,
  }
}

// An event as the worker holds it after a claim with the given attempt count.
async function createClaimedEvent(attempts: number) {
  const event = await db.notificationEvent.create({
    data: {
      type: NotificationEventType.ANNOUNCEMENT,
      actorId: null,
      params: {},
      status: NotificationEventStatus.PROCESSING,
      attempts,
      lockedUntil: new Date(Date.now() + 60_000),
    },
  })
  actorlessEventIds.push(event.id)
  return event
}

async function createProcessedEvent(status: NotificationEventStatus, processedAt: Date) {
  const event = await db.notificationEvent.create({
    data: {
      type: NotificationEventType.ANNOUNCEMENT,
      actorId: null,
      params: {},
      status,
      processedAt,
    },
  })
  actorlessEventIds.push(event.id)
  return event
}

describe('notification pipeline', () => {
  beforeAll(async () => {
    await drain()
    fixtures = await createFixtures()
  })

  afterAll(async () => {
    if (fixtures) {
      const userIds = Object.values(fixtures.users).map((user) => user.id)
      await db.notificationEvent.deleteMany({
        where: { OR: [{ actorId: { in: userIds } }, { id: { in: actorlessEventIds } }] },
      })
      await db.listing.deleteMany({
        where: { id: { in: [fixtures.listing.id, ...extraListingIds] } },
      })
      await db.user.deleteMany({ where: { clerkId: { startsWith: prefix } } })
      await db.game.delete({ where: { id: fixtures.game.id } })
      await db.device.delete({ where: { id: fixtures.device.id } })
      await db.deviceBrand.delete({ where: { id: fixtures.brand.id } })
      await db.emulator.delete({ where: { id: fixtures.emulator.id } })
      await db.system.delete({ where: { id: fixtures.system.id } })
      await db.performanceScale.delete({ where: { id: fixtures.performance.id } })
    }
    await db.$disconnect()
  })

  it('collapses votes into one open row, counts events and renders the newest actor first', async () => {
    await vote(fixtures.users.bob.id)
    await vote(fixtures.users.alice.id)
    await vote(fixtures.users.bob.id)
    await vote(fixtures.users.alice.id)
    await drain()

    const rows = await authorNotifications(NotificationType.LISTING_VOTE_UP)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.eventCount).toBe(4)
    expect(await actorIds(rows[0]?.id)).toEqual([fixtures.users.alice.id, fixtures.users.bob.id])

    const page = await inbox.list(fixtures.users.author.id, { limit: 10 })
    const item = page.notifications.find((n) => n.id === rows[0]?.id)
    expect(item?.title).toBe('2 people upvoted your Handheld Report')
    expect(item?.message).toBe(
      `alice and 1 other person upvoted your Handheld Report for Metroid Prime on ${fixtures.brand.name} Pocket 5 with ${fixtures.emulator.name}.`,
    )
  })

  it('skips the actor, blocked users and banned recipients', async () => {
    await vote(fixtures.users.author.id)
    await vote(fixtures.users.blocked.id)
    await db.$transaction((tx) =>
      recordReportVoted(tx, {
        listingId: fixtures.listing.id,
        listingType: 'handheld',
        userId: fixtures.users.carol.id,
        action: 'created',
        value: false,
      }),
    )
    await drain()

    // Recipients are resolved when the event is processed, so drain while the banned user owns it.
    await db.listing.update({
      where: { id: fixtures.listing.id },
      data: { authorId: fixtures.users.banned.id },
    })
    await vote(fixtures.users.alice.id, false)
    await drain()
    await db.listing.update({
      where: { id: fixtures.listing.id },
      data: { authorId: fixtures.users.author.id },
    })

    const up = await authorNotifications(NotificationType.LISTING_VOTE_UP)
    expect(up).toHaveLength(1)
    expect(await actorIds(up[0]?.id)).toEqual([fixtures.users.alice.id, fixtures.users.bob.id])
    expect(up[0]?.eventCount).toBe(4)
    const down = await authorNotifications(NotificationType.LISTING_VOTE_DOWN)
    expect(down).toHaveLength(1)
    expect(await actorIds(down[0]?.id)).toEqual([fixtures.users.carol.id])
    expect(await db.notification.count({ where: { userId: fixtures.users.banned.id } })).toBe(0)
  })

  it('starts a new row after the open one is read', async () => {
    const [open] = await authorNotifications(NotificationType.LISTING_VOTE_UP)
    if (!open) throw new Error('Expected an open vote notification')
    await inbox.markRead(fixtures.users.author.id, open.id)
    await vote(fixtures.users.carol.id)
    await drain()

    const rows = await authorNotifications(NotificationType.LISTING_VOTE_UP)
    expect(rows).toHaveLength(2)
    expect(await actorIds(rows[1]?.id)).toEqual([fixtures.users.carol.id])
    expect(rows[1]?.eventCount).toBe(1)
    expect(rows[1]?.isRead).toBe(false)
  })

  it('groups comments on a report and names the game, device and emulator', async () => {
    for (const user of [fixtures.users.alice, fixtures.users.bob]) {
      await db.$transaction(async (tx) => {
        const comment = await tx.comment.create({
          data: { content: 'Runs well', userId: user.id, listingId: fixtures.listing.id },
        })
        await recordCommentCreated(tx, {
          listingType: 'handheld',
          reportId: fixtures.listing.id,
          commentId: comment.id,
          parentId: null,
          userId: user.id,
        })
      })
    }
    await drain()

    const rows = await authorNotifications(NotificationType.LISTING_COMMENT)
    expect(rows).toHaveLength(1)
    const page = await inbox.list(fixtures.users.author.id, { limit: 10 })
    expect(page.notifications.find((n) => n.id === rows[0]?.id)?.message).toBe(
      `bob and 1 other person commented on your Handheld Report for Metroid Prime on ${fixtures.brand.name} Pocket 5 with ${fixtures.emulator.name}.`,
    )
  })

  it('rolls the event back with the domain write', async () => {
    const before = await db.notificationEvent.count({
      where: { actorId: fixtures.users.alice.id },
    })
    await expect(
      db.$transaction(async (tx) => {
        await recordReportVoted(tx, {
          listingId: fixtures.listing.id,
          listingType: 'handheld',
          userId: fixtures.users.alice.id,
          action: 'created',
          value: true,
        })
        throw new Error('domain write failed')
      }),
    ).rejects.toThrow('domain write failed')
    expect(await db.notificationEvent.count({ where: { actorId: fixtures.users.alice.id } })).toBe(
      before,
    )
  })

  it('skips rows locked by another worker and reclaims expired leases', async () => {
    await vote(fixtures.users.bob.id)
    const pending = await db.notificationEvent.findFirstOrThrow({
      where: { actorId: fixtures.users.bob.id, status: NotificationEventStatus.PENDING },
    })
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
    expect(await events.claim(claimArgs())).not.toContainEqual(
      expect.objectContaining({ id: pending.id }),
    )

    await db.notificationEvent.update({
      where: { id: pending.id },
      data: { lockedUntil: new Date(Date.now() - 1000) },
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

  it('writes a large audience in chunks and a retried chunk writes nothing new', async () => {
    const event = await createClaimedEvent(1)
    const { author, alice, bob, carol } = fixtures.users
    const draft = announcementDraft(event.id, [author.id, alice.id, bob.id, carol.id])
    const recipients = new NotificationRecipientRepository(db)
    let chunks = 0
    const beforeChunk = async () => {
      chunks += 1
    }

    expect(await recipients.insertInChunks(draft, 1, 3, beforeChunk)).toBe(4)
    expect(chunks).toBe(2)
    expect(await recipients.insertInChunks(draft, 1, 3, beforeChunk)).toBe(0)
    expect(await db.notification.count({ where: { eventId: event.id } })).toBe(4)
    expect(await new NotificationDeliveryRepository(db).countForEvent(event.id)).toBe(4)
  })

  it('merges a retried grouped event once, even after a later event took the row', async () => {
    const { author, alice, bob } = fixtures.users
    const first = await createClaimedEvent(1)
    const second = await createClaimedEvent(1)
    const grouped = (eventId: string, actorId: string): NotificationDraft => ({
      ...announcementDraft(eventId, [author.id]),
      groupKey: `${prefix}-retry`,
      actorId,
    })
    const recipients = new NotificationRecipientRepository(db)

    expect(await recipients.insert(grouped(first.id, alice.id), 1)).toBe(1)
    expect(await recipients.insert(grouped(second.id, bob.id), 1)).toBe(1)
    // The first event is retried after its row was merged into by the second.
    expect(await recipients.insert(grouped(first.id, alice.id), 1)).toBe(0)

    const [row] = await db.notification.findMany({
      where: { userId: author.id, groupKey: `${prefix}-retry` },
    })
    expect(row?.eventCount).toBe(2)
    expect((await actorIds(row?.id)).sort()).toEqual([alice.id, bob.id].sort())
  })

  it('writes nothing for a claim that is no longer held', async () => {
    const event = await createClaimedEvent(2)
    const recipients = new NotificationRecipientRepository(db)

    expect(await recipients.insert(announcementDraft(event.id, [fixtures.users.alice.id]), 1)).toBe(
      0,
    )
    expect(await db.notification.count({ where: { eventId: event.id } })).toBe(0)
    expect(await new NotificationDeliveryRepository(db).countForEvent(event.id)).toBe(0)
  })

  it('clears the delivery records once the worker completes an event', async () => {
    await vote(fixtures.users.carol.id)
    const pending = await db.notificationEvent.findFirstOrThrow({
      where: { actorId: fixtures.users.carol.id, status: NotificationEventStatus.PENDING },
    })
    await drain()

    expect(
      await db.notificationEvent.findUniqueOrThrow({
        where: { id: pending.id },
        select: { status: true, recipientCount: true },
      }),
    ).toEqual({ status: NotificationEventStatus.DONE, recipientCount: 1 })
    expect(await new NotificationDeliveryRepository(db).countForEvent(pending.id)).toBe(0)
  })

  it('drops a deleted actor from the row and keeps the other actors', async () => {
    await vote(fixtures.users.dave.id)
    const event = await db.notificationEvent.findFirstOrThrow({
      where: { actorId: fixtures.users.dave.id },
    })
    actorlessEventIds.push(event.id)
    await drain()
    const [open] = (await authorNotifications(NotificationType.LISTING_VOTE_UP)).filter(
      (row) => !row.isRead,
    )
    expect(await actorIds(open?.id)).toEqual([fixtures.users.dave.id, fixtures.users.carol.id])

    await db.user.delete({ where: { id: fixtures.users.dave.id } })

    expect(await actorIds(open?.id)).toEqual([fixtures.users.carol.id])
    const page = await inbox.list(fixtures.users.author.id, { limit: 10 })
    expect(page.notifications.find((n) => n.id === open?.id)).toMatchObject({
      title: 'New upvote on your Handheld Report',
      message: expect.stringMatching(/^carol upvoted your Handheld Report for /),
    })
  })

  it('tells each follower and owner once per approved report and groups later reports', async () => {
    const { alice, bob } = fixtures.users
    await db.gameFollow.create({ data: { userId: alice.id, gameId: fixtures.game.id } })
    await db.userDevicePreference.createMany({
      data: [alice, bob].map((user) => ({ userId: user.id, deviceId: fixtures.device.id })),
    })

    await approve((await createApprovedListing()).id)
    await drain()

    const aliceGame = await notificationsFor(alice.id, NotificationType.FOLLOWED_GAME_NEW_LISTING)
    expect(aliceGame).toHaveLength(1)
    expect(await notificationsFor(alice.id, NotificationType.NEW_DEVICE_LISTING)).toHaveLength(0)
    const bobDevice = await notificationsFor(bob.id, NotificationType.NEW_DEVICE_LISTING)
    expect(bobDevice).toHaveLength(1)
    expect(await notificationsFor(bob.id, NotificationType.FOLLOWED_GAME_NEW_LISTING)).toHaveLength(
      0,
    )

    await approve((await createApprovedListing()).id)
    await drain()

    const grouped = await notificationsFor(alice.id, NotificationType.FOLLOWED_GAME_NEW_LISTING)
    expect(grouped).toHaveLength(1)
    expect(grouped[0]?.eventCount).toBe(2)
    expect(grouped[0]?.groupKey).toBe(`new-reports:game:${fixtures.game.id}:handheld`)
    const page = await inbox.list(alice.id, { limit: 20 })
    expect(page.notifications.find((n) => n.id === grouped[0]?.id)).toMatchObject({
      title: '2 new Handheld Reports for Metroid Prime',
      message: '2 new Handheld Reports were approved for Metroid Prime, a game you follow.',
      actionUrl: `/games/${fixtures.game.id}`,
    })
    expect(
      (await notificationsFor(bob.id, NotificationType.NEW_DEVICE_LISTING))[0]?.eventCount,
    ).toBe(2)
  })

  it('only claims event types this build knows', async () => {
    await drain()
    await vote(fixtures.users.carol.id)
    const pending = await db.notificationEvent.findFirstOrThrow({
      where: { actorId: fixtures.users.carol.id, status: NotificationEventStatus.PENDING },
    })
    const events = new NotificationEventRepository(db)

    const skipped = await events.claim(claimArgs([NotificationEventType.ANNOUNCEMENT]))
    expect(skipped.map((event) => event.id)).not.toContain(pending.id)

    const claimed = await events.claim(claimArgs())
    const event = claimed.find((candidate) => candidate.id === pending.id)
    expect(event?.attempts).toBe(1)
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
        lockedUntil: new Date(Date.now() - 1000),
      },
    })
    actorlessEventIds.push(event.id)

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

  it('deletes old processed events and old read notifications, and keeps unread ones', async () => {
    const oldDone = await createProcessedEvent(NotificationEventStatus.DONE, daysAgo(31))
    const recentDone = await createProcessedEvent(NotificationEventStatus.DONE, daysAgo(29))
    const oldFailed = await createProcessedEvent(NotificationEventStatus.FAILED, daysAgo(91))
    const recentFailed = await createProcessedEvent(NotificationEventStatus.FAILED, daysAgo(89))
    const notification = await db.notification.create({
      data: {
        userId: fixtures.users.alice.id,
        type: NotificationType.FEATURE_ANNOUNCEMENT,
        category: NotificationCategory.SYSTEM,
        eventId: oldDone.id,
        params: { kind: 'announcement', title: 'Hello', message: 'World', actionUrl: null },
      },
    })

    const sevenMonthsAgo = daysAgo(213)
    const announcement = {
      userId: fixtures.users.bob.id,
      type: NotificationType.FEATURE_ANNOUNCEMENT,
      category: NotificationCategory.SYSTEM,
      params: { kind: 'announcement', title: 'Hello', message: 'World', actionUrl: null },
    }
    const oldRead = await db.notification.create({
      data: { ...announcement, isRead: true, lastEventAt: sevenMonthsAgo },
    })
    const oldUnread = await db.notification.create({
      data: { ...announcement, lastEventAt: sevenMonthsAgo },
    })
    const recentRead = await db.notification.create({
      data: { ...announcement, isRead: true, lastEventAt: daysAgo(150) },
    })
    await db.notificationActor.create({
      data: { notificationId: oldRead.id, userId: fixtures.users.alice.id },
    })

    expect(await worker.deleteExpired()).toBeGreaterThanOrEqual(3)

    const kept = await db.notification.findMany({
      where: { id: { in: [oldRead.id, oldUnread.id, recentRead.id] } },
      select: { id: true },
    })
    expect(kept.map((row) => row.id).sort()).toEqual([oldUnread.id, recentRead.id].sort())
    expect(await db.notificationActor.count({ where: { notificationId: oldRead.id } })).toBe(0)

    const remaining = await db.notificationEvent.findMany({
      where: { id: { in: [oldDone.id, recentDone.id, oldFailed.id, recentFailed.id] } },
      select: { id: true },
    })
    expect(remaining.map((event) => event.id).sort()).toEqual(
      [recentDone.id, recentFailed.id].sort(),
    )
    expect(
      await db.notification.findUniqueOrThrow({
        where: { id: notification.id },
        select: { eventId: true },
      }),
    ).toEqual({ eventId: null })
  })
})
