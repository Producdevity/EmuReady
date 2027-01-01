import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  type NotificationDraft,
  NotificationRecipientRepository,
} from '@/features/notifications/server/recipients/notification-recipient.repository'
import { createAccountDeletionRepository } from '@/server/api/users-composition'
import { recordCommentCreated } from '@/server/notifications/events/comment-events'
import {
  NotificationEventStatus,
  NotificationEventType,
  NotificationType,
  type User,
} from '@orm/client'
import { waitUntilBlockedBy } from './locks'
import {
  db,
  inbox,
  nextId,
  daysAgo,
  createUsers,
  catalog,
  createHandheldReport,
  drain,
  vote,
  voteInOrder,
  notificationsFor,
  actorIds,
  inboxItem,
  createClaimedEvent,
  deliver,
  holdTransaction,
  setupNotificationDatabase,
  announcementDraft,
  ANNOUNCEMENT_PARAMS,
} from './notifications.fixtures'

setupNotificationDatabase()

async function comment(user: User, reportId: string) {
  await db.$transaction(async (tx) => {
    const created = await tx.comment.create({
      data: { content: 'Runs well', userId: user.id, listingId: reportId },
    })
    await recordCommentCreated(tx, {
      listingType: 'handheld',
      reportId,
      commentId: created.id,
      parentId: null,
      userId: user.id,
    })
  })
}

async function claimedEventAt(actorId: string, createdAt: Date) {
  return db.notificationEvent.create({
    data: {
      type: NotificationEventType.ANNOUNCEMENT,
      actorId,
      params: {},
      status: NotificationEventStatus.PROCESSING,
      attempts: 1,
      lockedUntil: daysAgo(-1),
      createdAt,
    },
  })
}

function groupedDraft(recipientId: string, groupKey: string) {
  return (eventId: string, actorId: string, title: string) => ({
    ...announcementDraft(eventId, [recipientId]),
    groupKey,
    actorId,
    params: { ...ANNOUNCEMENT_PARAMS, title },
  })
}

async function titleOf(id: string) {
  const row = await db.notification.findUniqueOrThrow({ where: { id } })
  return z.object({ title: z.string() }).parse(row.params).title
}

describe('grouping', () => {
  it('collapses votes into one unread row, counts events and renders the newest actor first', async () => {
    const [author, alice, bob] = await createUsers('author', 'alice', 'bob')
    const report = await createHandheldReport(author)
    await voteInOrder(report.listing.id, [bob, alice])

    const rows = await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.eventCount).toBe(2)
    expect(await actorIds(rows[0]?.id)).toEqual([alice.id, bob.id])
    expect(await inboxItem(author.id, rows[0]?.id)).toMatchObject({
      title: '2 people upvoted your Handheld Report',
      message: `alice and 1 other person upvoted your Handheld Report for ${report.setup} with ${catalog().emulator.name}.`,
    })
  })

  it('starts a new row after the unread one is read', async () => {
    const [author, alice, frank] = await createUsers('author', 'alice', 'frank')
    const report = await createHandheldReport(author)
    await vote(alice.id, report.listing.id)
    await drain()
    const [open] = await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)
    await inbox.markRead(author.id, open?.id ?? '')
    await vote(frank.id, report.listing.id)
    await drain()

    const rows = await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)
    expect(rows).toHaveLength(2)
    expect(await actorIds(rows[1]?.id)).toEqual([frank.id])
    expect(rows[1]).toMatchObject({ eventCount: 1, isRead: false })
  })

  it('closes every group when all notifications are marked read', async () => {
    const [author, alice, bob] = await createUsers('author', 'alice', 'bob')
    const first = await createHandheldReport(author)
    const second = await createHandheldReport(author)
    await vote(alice.id, first.listing.id)
    await vote(alice.id, second.listing.id)
    await drain()
    await inbox.markAllRead(author.id)
    await vote(bob.id, first.listing.id)
    await vote(bob.id, second.listing.id)
    await drain()

    const rows = await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)
    expect(rows.map((row) => [row.isRead, row.eventCount])).toEqual([
      [true, 1],
      [true, 1],
      [false, 1],
      [false, 1],
    ])
    expect(await inbox.unreadCount(author.id)).toBe(2)
  })

  it('keeps notices without a group apart', async () => {
    const [alice] = await createUsers('alice')
    expect(await deliver({ audience: { kind: 'users', userIds: [alice.id] } })).toEqual([alice.id])
    expect(await deliver({ audience: { kind: 'users', userIds: [alice.id] } })).toEqual([alice.id])
    expect(
      await db.notification.count({
        where: { userId: alice.id, type: NotificationType.FEATURE_ANNOUNCEMENT },
      }),
    ).toBe(2)
  })

  it('groups comments on a report and names the game, device and emulator', async () => {
    const [author, alice, bob] = await createUsers('author', 'alice', 'bob')
    const report = await createHandheldReport(author)
    for (const user of [alice, bob]) {
      await comment(user, report.listing.id)
      await drain()
    }

    const rows = await notificationsFor(author.id, NotificationType.LISTING_COMMENT)
    expect(rows).toHaveLength(1)
    expect((await inboxItem(author.id, rows[0]?.id))?.message).toBe(
      `bob and 1 other person commented on your Handheld Report for ${report.setup} with ${catalog().emulator.name}.`,
    )
  })

  it('takes a deleted account out of the count and drops its undelivered comments', async () => {
    const [author, alice, bob] = await createUsers('author', 'alice', 'bob')
    const report = await createHandheldReport(author)
    for (const user of [alice, bob, alice]) {
      await comment(user, report.listing.id)
      await drain()
    }
    const [row] = await notificationsFor(author.id, NotificationType.LISTING_COMMENT)
    expect(row?.eventCount).toBe(3)

    // Bob comments again, and deletes his account before the event is delivered.
    await comment(bob, report.listing.id)
    await createAccountDeletionRepository(db).deleteAccount({ id: bob.id })
    await drain()

    const after = await db.notification.findUniqueOrThrow({ where: { id: row?.id } })
    expect(after.eventCount).toBe(2)
    expect(after.groupKey).toBe(row?.groupKey)
    expect(await actorIds(row?.id)).toEqual([alice.id])
    expect((await inboxItem(author.id, row?.id))?.message).toMatch(
      /^alice left 2 comments on your Handheld Report for /,
    )
  })

  it('closes a group whose events all came from a deleted account', async () => {
    const [author, bob, carol] = await createUsers('author', 'bob', 'carol')
    const report = await createHandheldReport(author)
    async function commentAndDeliver(user: User) {
      await comment(user, report.listing.id)
      await drain()
    }
    await commentAndDeliver(bob)
    await commentAndDeliver(bob)
    const [emptied] = await notificationsFor(author.id, NotificationType.LISTING_COMMENT)

    await createAccountDeletionRepository(db).deleteAccount({ id: bob.id })
    const closed = await db.notification.findUniqueOrThrow({ where: { id: emptied?.id } })
    expect(closed.eventCount).toBe(1)
    expect(closed.groupKey).toBeNull()

    // A later comment starts a new row instead of adding to the emptied one.
    await commentAndDeliver(carol)
    const rows = await notificationsFor(author.id, NotificationType.LISTING_COMMENT)
    const fresh = rows.find((row) => row.id !== emptied?.id)
    expect(rows).toHaveLength(2)
    expect(fresh?.eventCount).toBe(1)
    expect(await actorIds(fresh?.id)).toEqual([carol.id])
    expect(
      (await db.notification.findUniqueOrThrow({ where: { id: emptied?.id } })).eventCount,
    ).toBe(1)
  })

  it('orders actors by the time of their latest event, whatever order the events are delivered in', async () => {
    const [alice, bob, carol] = await createUsers('alice', 'bob', 'carol')
    const groupKey = nextId()
    const draft = groupedDraft(alice.id, groupKey)
    async function deliverEventAt(actorId: string, createdAt: Date, title: string) {
      const event = await claimedEventAt(actorId, createdAt)
      await new NotificationRecipientRepository(db).insert(draft(event.id, actorId, title), 1)
    }

    await deliverEventAt(bob.id, daysAgo(1), 'newest')
    await deliverEventAt(carol.id, daysAgo(2), 'older')
    const row = await db.notification.findFirstOrThrow({ where: { userId: alice.id, groupKey } })
    expect(await actorIds(row.id)).toEqual([bob.id, carol.id])
    // The row keeps the params of its newest event.
    expect(await titleOf(row.id)).toBe('newest')

    // An older event of an actor already in the row does not move them back.
    await deliverEventAt(bob.id, daysAgo(3), 'oldest')
    expect(await actorIds(row.id)).toEqual([bob.id, carol.id])
    expect(await titleOf(row.id)).toBe('newest')
    expect((await db.notification.findUniqueOrThrow({ where: { id: row.id } })).eventCount).toBe(3)

    await deliverEventAt(carol.id, daysAgo(0), 'latest')
    expect(await titleOf(row.id)).toBe('latest')
  })

  it('keeps the newest params when an older event waits for a newer delivery to commit', async () => {
    const [alice, bob, carol, dave] = await createUsers('alice', 'bob', 'carol', 'dave')
    const groupKey = nextId()
    const draft = groupedDraft(alice.id, groupKey)

    const first = await claimedEventAt(bob.id, daysAgo(3))
    await new NotificationRecipientRepository(db).insert(draft(first.id, bob.id, 'oldest'), 1)
    const newest = await claimedEventAt(carol.id, daysAgo(1))
    const older = await claimedEventAt(dave.id, daysAgo(2))

    const newestDelivery = holdTransaction(async (tx) => {
      await new NotificationRecipientRepository(tx).insert(draft(newest.id, carol.id, 'newest'), 1)
    })
    const newestPid = await newestDelivery.ready
    // Starts before the newest delivery commits, so its snapshot predates it.
    const olderDelivery = new NotificationRecipientRepository(db).insert(
      draft(older.id, dave.id, 'older'),
      1,
    )
    await waitUntilBlockedBy(db, newestPid)
    await newestDelivery.release()
    await olderDelivery

    const row = await db.notification.findFirstOrThrow({ where: { userId: alice.id, groupKey } })
    expect(row.eventCount).toBe(3)
    expect(await titleOf(row.id)).toBe('newest')
    expect(await actorIds(row.id)).toEqual([carol.id, dave.id, bob.id])
  })

  it('merges a retried grouped event once, even after a later event took the row', async () => {
    const [author, alice, bob] = await createUsers('author', 'alice', 'bob')
    const first = await createClaimedEvent(1)
    const second = await createClaimedEvent(1)
    const groupKey = nextId()
    const grouped = (eventId: string, actorId: string): NotificationDraft => ({
      ...announcementDraft(eventId, [author.id]),
      groupKey,
      actorId,
    })
    const recipients = new NotificationRecipientRepository(db)

    expect(await recipients.insert(grouped(first.id, alice.id), 1)).toBe(1)
    expect(await recipients.insert(grouped(second.id, bob.id), 1)).toBe(1)
    // The first event is retried after its row was merged into by the second.
    expect(await recipients.insert(grouped(first.id, alice.id), 1)).toBe(0)

    const [row] = await db.notification.findMany({ where: { userId: author.id, groupKey } })
    expect(row?.eventCount).toBe(2)
    expect((await actorIds(row?.id)).sort()).toEqual([alice.id, bob.id].sort())
  })
})
