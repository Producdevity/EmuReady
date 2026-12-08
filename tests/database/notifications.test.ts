import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { NotificationEventRepository } from '@/features/notifications/server/events/notification-event.repository'
import { NotificationInboxService } from '@/features/notifications/server/inbox/notification-inbox.service'
import {
  type NotificationDraft,
  NotificationRecipientRepository,
} from '@/features/notifications/server/recipients/notification-recipient.repository'
import { NotificationWorker } from '@/features/notifications/server/worker/notification.worker'
import { recordCommentCreated } from '@/server/notifications/events/comment-events'
import { recordReportVoted } from '@/server/notifications/events/report-events'
import { createPrismaClient } from '@/server/prisma-client'
import { NotificationEventStatus, NotificationEventType, NotificationType } from '@orm/client'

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

async function createUser(name: string) {
  return db.user.create({
    data: { clerkId: `${prefix}-${name}`, email: `${prefix}-${name}@example.invalid`, name },
  })
}

async function createFixtures() {
  const [author, alice, bob, carol, blocked, banned] = await Promise.all(
    ['author', 'alice', 'bob', 'carol', 'blocked', 'banned'].map(createUser),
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
    users: { author, alice, bob, carol, blocked, banned },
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

async function authorNotifications(type: NotificationType) {
  return db.notification.findMany({
    where: { userId: fixtures.users.author.id, type },
    orderBy: { createdAt: 'asc' },
  })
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
      await db.listing.delete({ where: { id: fixtures.listing.id } })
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

  it('collapses votes into one open row and renders the newest actor first', async () => {
    await vote(fixtures.users.alice.id)
    await vote(fixtures.users.bob.id)
    await vote(fixtures.users.alice.id)
    await drain()

    const rows = await authorNotifications(NotificationType.LISTING_VOTE_UP)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.actorIds).toEqual([fixtures.users.bob.id, fixtures.users.alice.id])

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
    expect(up[0]?.actorIds).not.toContain(fixtures.users.author.id)
    expect(up[0]?.actorIds).not.toContain(fixtures.users.blocked.id)
    const down = await authorNotifications(NotificationType.LISTING_VOTE_DOWN)
    expect(down.map((row) => row.actorIds)).toEqual([[fixtures.users.carol.id]])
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
    expect(rows[1]?.actorIds).toEqual([fixtures.users.carol.id])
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
    const whileLocked = await events.claim(20, 60)
    release.resolve()
    await holder
    expect(whileLocked.map((event) => event.id)).not.toContain(pending.id)

    const claimed = await events.claim(20, 60)
    expect(claimed.map((event) => event.id)).toContain(pending.id)
    expect(await events.claim(20, 60)).not.toContainEqual(
      expect.objectContaining({ id: pending.id }),
    )

    await db.notificationEvent.update({
      where: { id: pending.id },
      data: { lockedUntil: new Date(Date.now() - 1000) },
    })
    const reclaimed = await events.claim(20, 60)
    expect(reclaimed.find((event) => event.id === pending.id)?.attempts).toBe(2)

    // The first claim (attempts 1) lost the event: its writes change nothing.
    expect(await events.renewLease(pending.id, 1, 60)).toBe(false)
    expect(await events.complete(pending.id, 1, 0)).toBe(false)
    await events.reschedule(pending.id, 1, 0, 0, 'stale')
    await events.fail(pending.id, 1, 'stale')
    expect(
      await db.notificationEvent.findUniqueOrThrow({
        where: { id: pending.id },
        select: { status: true, lastError: true },
      }),
    ).toEqual({ status: NotificationEventStatus.PROCESSING, lastError: null })

    expect(await events.renewLease(pending.id, 2, 60)).toBe(true)
    expect(await events.complete(pending.id, 2, 0)).toBe(true)
    await events.reschedule(pending.id, 2, 0, 0, 'late')
    expect(
      (await db.notificationEvent.findUniqueOrThrow({ where: { id: pending.id } })).status,
    ).toBe(NotificationEventStatus.DONE)
  })

  it('writes a large audience in chunks without duplicates', async () => {
    const event = await db.notificationEvent.create({
      data: {
        type: NotificationEventType.ANNOUNCEMENT,
        actorId: null,
        params: {},
        status: NotificationEventStatus.DONE,
      },
    })
    actorlessEventIds.push(event.id)
    const { author, alice, bob, carol } = fixtures.users
    const userIds = [author.id, alice.id, bob.id, carol.id]
    const draft: NotificationDraft = {
      eventId: event.id,
      audience: { kind: 'users', userIds },
      type: NotificationType.FEATURE_ANNOUNCEMENT,
      groupKey: null,
      params: { kind: 'announcement', title: 'Hello', message: 'World', actionUrl: null },
      actorId: null,
      applyBanFilter: true,
      applyBlockFilter: false,
      mutedListingId: null,
      mutedPcListingId: null,
    }
    const recipients = new NotificationRecipientRepository(db)
    let chunks = 0
    const beforeChunk = async () => {
      chunks += 1
    }

    expect(await recipients.insertInChunks(draft, 3, beforeChunk)).toBe(4)
    expect(chunks).toBe(2)
    // A retry writes nothing new.
    expect(await recipients.insertInChunks(draft, 3, beforeChunk)).toBe(0)
    expect(await db.notification.count({ where: { eventId: event.id } })).toBe(4)
  })
})
