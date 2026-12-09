import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { AccountDeletionRepository } from '@/features/accounts/server/account-deletion.repository'
import { NotificationDeliveryRepository } from '@/features/notifications/server/recipients/notification-delivery.repository'
import { NotificationFanoutRepository } from '@/features/notifications/server/recipients/notification-fanout.repository'
import {
  type NotificationDraft,
  NotificationRecipientRepository,
} from '@/features/notifications/server/recipients/notification-recipient.repository'
import { NotificationRecipientsService } from '@/features/notifications/server/recipients/notification-recipients.service'
import { MAX_ATTEMPTS } from '@/features/notifications/server/worker/notification.worker'
import { recordCommentCreated } from '@/server/notifications/events/comment-events'
import { NotificationEventRepository } from '@/server/notifications/events/notification-event.repository'
import {
  recordReportDecision,
  recordReportVoted,
} from '@/server/notifications/events/report-events'
import {
  ApprovalStatus,
  EntitlementSource,
  EntitlementStatus,
  NotificationCategory,
  NotificationEventStatus,
  NotificationEventType,
  NotificationSubjectType,
  NotificationType,
  Prisma,
  Role,
  type User,
} from '@orm/client'
import {
  db,
  worker,
  inbox,
  prefix,
  nextId,
  claimArgs,
  daysAgo,
  createUser,
  createUsers,
  catalog,
  createHandheldReport,
  createListing,
  createPcReport,
  drain,
  vote,
  voteInOrder,
  notificationsFor,
  actorIds,
  inboxItem,
  approve,
  ANNOUNCEMENT_PARAMS,
  announcementDraft,
  createClaimedEvent,
  createProcessedEvent,
  deliver,
  names,
  setupNotificationDatabase,
  trackActorlessEvent,
  holdTransaction,
  waitUntilBlockedBy,
} from './notifications.fixtures'

setupNotificationDatabase()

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

  it('records one vote event per voter and report, however often the vote is repeated', async () => {
    const [author, alice, bob] = await createUsers('author', 'alice', 'bob')
    const report = await createHandheldReport(author)
    const voteEvents = (userId: string) =>
      db.notificationEvent.count({
        where: { type: NotificationEventType.LISTING_VOTED, actorId: userId },
      })
    await vote(bob.id, report.listing.id)
    await vote(alice.id, report.listing.id)
    // Vote, remove, vote again: the removal records nothing and the new vote reuses the key.
    await db.$transaction((tx) =>
      recordReportVoted(tx, {
        listingId: report.listing.id,
        listingType: 'handheld',
        userId: bob.id,
        action: 'deleted',
        value: true,
      }),
    )
    await vote(bob.id, report.listing.id)
    await drain()

    expect(await voteEvents(bob.id)).toBe(1)
    expect(await voteEvents(alice.id)).toBe(1)
    const rows = await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.eventCount).toBe(2)
  })

  it('skips an event whose dedupe key is taken and records other keys', async () => {
    const admin = await createUser('admin', Role.ADMIN)
    const events = new NotificationEventRepository(db)
    const key = `${prefix}-dedupe`
    const announcement = {
      type: NotificationEventType.ANNOUNCEMENT,
      actorId: admin.id,
      subjectType: null,
      subjectId: null,
      params: {
        notificationType: NotificationType.FEATURE_ANNOUNCEMENT,
        title: 'Hello',
        message: 'World',
        actionUrl: null,
      },
    } as const
    expect(await events.record(announcement, { dedupeKey: key })).toBe(true)
    expect(
      await db.$transaction((tx) =>
        new NotificationEventRepository(tx).record(announcement, { dedupeKey: key }),
      ),
    ).toBe(false)
    expect(await events.record(announcement, { dedupeKey: `${key}-other` })).toBe(true)
    expect(await events.record(announcement)).toBe(true)
    expect(await events.record(announcement)).toBe(true)
    // Removed before a drain: these announcements would reach every user.
    expect(await db.notificationEvent.deleteMany({ where: { actorId: admin.id } })).toEqual({
      count: 4,
    })
  })

  it('skips the actor, a voter the author blocked, and a banned author', async () => {
    const [author, blocked, carol, bannedAuthor] = await createUsers(
      'author',
      'blocked',
      'carol',
      'banned',
    )
    await db.userBlock.create({ data: { blockerId: author.id, blockedId: blocked.id } })
    await db.userBan.create({ data: { userId: bannedAuthor.id, reason: 'test' } })
    const report = await createHandheldReport(author)
    const bannedReport = await createHandheldReport(bannedAuthor)
    await vote(author.id, report.listing.id)
    await vote(blocked.id, report.listing.id)
    await vote(carol.id, report.listing.id, { value: false })
    await vote(carol.id, bannedReport.listing.id)
    await drain()

    expect(await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)).toHaveLength(0)
    const down = await notificationsFor(author.id, NotificationType.LISTING_VOTE_DOWN)
    expect(down).toHaveLength(1)
    expect(await actorIds(down[0]?.id)).toEqual([carol.id])
    expect(await db.notification.count({ where: { userId: bannedAuthor.id } })).toBe(0)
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

  it('keeps one unread row per group and separate rows for notices without a group', async () => {
    const [alice] = await createUsers('alice')
    const groupKey = nextId()
    const row = {
      userId: alice.id,
      type: NotificationType.LISTING_VOTE_UP,
      category: NotificationCategory.ENGAGEMENT,
      groupKey,
      params: ANNOUNCEMENT_PARAMS,
    }
    await db.notification.create({ data: { ...row, isRead: true } })
    await db.notification.create({ data: row })
    await expect(db.notification.create({ data: row })).rejects.toBeInstanceOf(
      Prisma.PrismaClientKnownRequestError,
    )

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
      await db.$transaction(async (tx) => {
        const comment = await tx.comment.create({
          data: { content: 'Runs well', userId: user.id, listingId: report.listing.id },
        })
        await recordCommentCreated(tx, {
          listingType: 'handheld',
          reportId: report.listing.id,
          commentId: comment.id,
          parentId: null,
          userId: user.id,
        })
      })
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
    async function comment(user: User) {
      await db.$transaction(async (tx) => {
        const created = await tx.comment.create({
          data: { content: 'Runs well', userId: user.id, listingId: report.listing.id },
        })
        await recordCommentCreated(tx, {
          listingType: 'handheld',
          reportId: report.listing.id,
          commentId: created.id,
          parentId: null,
          userId: user.id,
        })
      })
    }
    for (const user of [alice, bob, alice]) {
      await comment(user)
      await drain()
    }
    const [row] = await notificationsFor(author.id, NotificationType.LISTING_COMMENT)
    expect(row?.eventCount).toBe(3)

    // Bob comments again, and deletes his account before the event is delivered.
    await comment(bob)
    await new AccountDeletionRepository(db).deleteAccount({ id: bob.id })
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
    async function comment(user: User) {
      await db.$transaction(async (tx) => {
        const created = await tx.comment.create({
          data: { content: 'Runs well', userId: user.id, listingId: report.listing.id },
        })
        await recordCommentCreated(tx, {
          listingType: 'handheld',
          reportId: report.listing.id,
          commentId: created.id,
          parentId: null,
          userId: user.id,
        })
      })
      await drain()
    }
    await comment(bob)
    await comment(bob)
    const [emptied] = await notificationsFor(author.id, NotificationType.LISTING_COMMENT)

    await new AccountDeletionRepository(db).deleteAccount({ id: bob.id })
    const closed = await db.notification.findUniqueOrThrow({ where: { id: emptied?.id } })
    expect(closed.eventCount).toBe(1)
    expect(closed.groupKey).toBeNull()

    // A later comment starts a new row instead of adding to the emptied one.
    await comment(carol)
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
    async function deliverEventAt(actorId: string, createdAt: Date, title = 'Announcement') {
      const event = await db.notificationEvent.create({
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
      await new NotificationRecipientRepository(db).insert(
        {
          ...announcementDraft(event.id, [alice.id]),
          groupKey,
          actorId,
          params: { ...ANNOUNCEMENT_PARAMS, title },
        },
        1,
      )
    }

    const titleOf = async (id: string) =>
      z
        .object({ title: z.string() })
        .parse((await db.notification.findUniqueOrThrow({ where: { id } })).params).title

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
    await waitUntilBlockedBy(newestPid)
    await newestDelivery.release()
    await olderDelivery

    const row = await db.notification.findFirstOrThrow({ where: { userId: alice.id, groupKey } })
    expect(row.eventCount).toBe(3)
    expect(await titleOf(row.id)).toBe('newest')
    expect(await actorIds(row.id)).toEqual([carol.id, dave.id, bob.id])
  })

  it('keeps the params of a row written before params_event_at existed from an older event', async () => {
    const [alice, bob, carol, dave] = await createUsers('alice', 'bob', 'carol', 'dave')
    const groupKey = nextId()
    const draft = groupedDraft(alice.id, groupKey)
    const recipients = new NotificationRecipientRepository(db)

    const first = await claimedEventAt(bob.id, daysAgo(2))
    await recipients.insert(draft(first.id, bob.id, 'before the column'), 1)
    const row = await db.notification.findFirstOrThrow({ where: { userId: alice.id, groupKey } })
    await db.notification.update({ where: { id: row.id }, data: { paramsEventAt: null } })

    const older = await claimedEventAt(carol.id, daysAgo(3))
    await recipients.insert(draft(older.id, carol.id, 'older'), 1)
    expect(await titleOf(row.id)).toBe('before the column')
    const afterOlder = await db.notification.findUniqueOrThrow({ where: { id: row.id } })
    expect(afterOlder.paramsEventAt).toEqual(first.createdAt)

    const newer = await claimedEventAt(dave.id, daysAgo(1))
    await recipients.insert(draft(newer.id, dave.id, 'newer'), 1)
    expect(await titleOf(row.id)).toBe('newer')
  })

  it('drops a deleted actor from the row and keeps the other actors', async () => {
    const [author, dave, frank, gina] = await createUsers('author', 'dave', 'frank', 'gina')
    const report = await createHandheldReport(author)
    await voteInOrder(report.listing.id, [frank, gina, dave])
    const [open] = await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)
    expect(await actorIds(open?.id)).toEqual([dave.id, gina.id, frank.id])
    expect((await inboxItem(author.id, open?.id))?.message).toMatch(
      /^dave and 2 other people upvoted/,
    )

    await db.user.delete({ where: { id: dave.id } })

    expect(await actorIds(open?.id)).toEqual([gina.id, frank.id])
    expect((await inboxItem(author.id, open?.id))?.message).toMatch(
      /^gina and 1 other person upvoted your Handheld Report for /,
    )
  })
})

describe('inbox', () => {
  it('reads, marks and deletes only the user’s own notifications', async () => {
    const [alice, bob] = await createUsers('alice', 'bob')
    await deliver({ audience: { kind: 'users', userIds: [alice.id] } })
    const [notification] = await notificationsFor(alice.id, NotificationType.FEATURE_ANNOUNCEMENT)
    const id = notification?.id ?? ''

    await expect(inbox.markRead(bob.id, id)).rejects.toThrow()
    await inbox.delete(bob.id, id)
    expect(await db.notification.findUnique({ where: { id }, select: { isRead: true } })).toEqual({
      isRead: false,
    })

    await inbox.markRead(alice.id, id)
    await inbox.markRead(alice.id, id)
    expect(await inbox.unreadCount(alice.id)).toBe(0)
    await inbox.delete(alice.id, id)
    expect(await db.notification.count({ where: { id } })).toBe(0)
  })
})

describe('recipient filters', () => {
  it('honours the in-app preference and uses the default when the user never set it', async () => {
    const [off, on, unset] = await createUsers('off', 'on', 'unset')
    await db.notificationPreference.createMany({
      data: [
        { userId: off.id, type: NotificationType.FEATURE_ANNOUNCEMENT, inAppEnabled: false },
        { userId: on.id, type: NotificationType.FEATURE_ANNOUNCEMENT, inAppEnabled: true },
      ],
    })

    const received = await deliver({
      audience: { kind: 'users', userIds: [off.id, on.id, unset.id] },
    })
    expect(names([off, on, unset], received)).toEqual(['on', 'unset'])
  })

  it('reaches the admin who sent an announcement', async () => {
    const admin = await createUser('admin', Role.ADMIN)
    const member = await createUser('member')
    const [draft] = await new NotificationRecipientsService(db).plan('unused', {
      type: NotificationEventType.ANNOUNCEMENT,
      actorId: admin.id,
      subjectType: null,
      subjectId: null,
      params: {
        notificationType: NotificationType.MAINTENANCE_NOTICE,
        title: 'Maintenance',
        message: 'Down for an hour',
        actionUrl: null,
      },
    })
    if (!draft) throw new Error('The announcement planned no draft')
    expect(draft.audience).toEqual({ kind: 'all' })

    // Delivered to two users instead of everyone, so other tests' users receive nothing.
    const received = await deliver({
      type: draft.type,
      params: draft.params,
      actorId: draft.actorId,
      audience: { kind: 'users', userIds: [admin.id, member.id] },
    })
    expect(names([admin, member], received)).toEqual(['admin', 'member'])
  })

  it('skips users who muted the Handheld Report or the PC Report', async () => {
    const [author, muted, listening] = await createUsers('author', 'muted', 'listening')
    const handheld = await createHandheldReport(author)
    const pc = await createPcReport(author)
    await db.listingNotificationPreference.create({
      data: { userId: muted.id, listingId: handheld.listing.id, isEnabled: false },
    })
    await db.pcListingNotificationPreference.create({
      data: { userId: muted.id, pcListingId: pc.pcListing.id, isEnabled: false },
    })
    const audience = { kind: 'users', userIds: [muted.id, listening.id] } as const

    for (const mute of [
      { mutedListingId: handheld.listing.id },
      { mutedPcListingId: pc.pcListing.id },
    ]) {
      expect(names([muted, listening], await deliver({ audience, ...mute }))).toEqual(['listening'])
    }
    expect(names([muted, listening], await deliver({ audience }))).toEqual(['listening', 'muted'])
  })

  it('skips hardware owners who turned off new-report notices, but not game followers', async () => {
    const [author, quiet, owner] = await createUsers('author', 'quiet', 'owner')
    const report = await createHandheldReport(author)
    await db.userSettings.create({ data: { userId: quiet.id, notifyOnNewListings: false } })
    await db.userDevicePreference.createMany({
      data: [quiet, owner].map((user) => ({ userId: user.id, deviceId: report.device.id })),
    })
    await db.userSocPreference.createMany({
      data: [quiet, owner].map((user) => ({ userId: user.id, socId: report.soc.id })),
    })
    await db.gameFollow.createMany({
      data: [quiet, owner].map((user) => ({ userId: user.id, gameId: report.game.id })),
    })
    const users = [quiet, owner]

    expect(
      names(users, await deliver({ audience: { kind: 'device', targetId: report.device.id } })),
    ).toEqual(['owner'])
    expect(
      names(users, await deliver({ audience: { kind: 'soc', targetId: report.soc.id } })),
    ).toEqual(['owner'])
    expect(
      names(
        users,
        await deliver({ audience: { kind: 'game_followers', targetId: report.game.id } }),
      ),
    ).toEqual(['owner', 'quiet'])
  })

  it('applies blocks in both directions, and staff stay reachable by actors who blocked them', async () => {
    const [actor, blockedByActor, blockerOfActor, plain] = await createUsers(
      'actor',
      'blockedByActor',
      'blockerOfActor',
      'plain',
    )
    const moderator = await createUser('moderator', Role.MODERATOR)
    const blockingModerator = await createUser('blockingModerator', Role.MODERATOR)
    await db.userBlock.createMany({
      data: [
        { blockerId: actor.id, blockedId: blockedByActor.id },
        { blockerId: blockerOfActor.id, blockedId: actor.id },
        { blockerId: actor.id, blockedId: moderator.id },
        { blockerId: blockingModerator.id, blockedId: actor.id },
      ],
    })
    const users = [blockedByActor, blockerOfActor, plain, moderator, blockingModerator]
    const audience = { kind: 'users', userIds: users.map((user) => user.id) } as const

    expect(
      names(users, await deliver({ audience, actorId: actor.id, applyBlockFilter: true })),
    ).toEqual(['moderator', 'plain'])
    expect(
      names(users, await deliver({ audience, actorId: actor.id, applyBlockFilter: false })),
    ).toHaveLength(users.length)
  })

  it('notifies nobody for a banned actor when skipBannedActor is set', async () => {
    const [actor, alice] = await createUsers('actor', 'alice')
    await db.userBan.create({ data: { userId: actor.id, reason: 'test' } })
    const draft = { audience: { kind: 'users', userIds: [alice.id] }, actorId: actor.id } as const

    expect(await deliver({ ...draft, skipBannedActor: true })).toEqual([])
    expect(await deliver({ ...draft, skipBannedActor: false })).toEqual([alice.id])
  })

  it('reaches a banned user only without the ban filter, as for their own ban notice', async () => {
    const [banned] = await createUsers('banned')
    await db.userBan.create({ data: { userId: banned.id, reason: 'test' } })
    const audience = { kind: 'users', userIds: [banned.id] } as const

    expect(await deliver({ audience, applyBanFilter: true })).toEqual([])
    expect(await deliver({ audience, applyBanFilter: false })).toEqual([banned.id])
  })

  it('resolves the staff, entitled, all and SoC audiences', async () => {
    const [plain, entitled, revoked, lapsed, socOwner] = await createUsers(
      'plain',
      'entitled',
      'revoked',
      'lapsed',
      'socOwner',
    )
    const moderator = await createUser('moderator', Role.MODERATOR)
    const admin = await createUser('admin', Role.ADMIN)
    await db.entitlement.createMany({
      data: [
        { userId: entitled.id, source: EntitlementSource.MANUAL },
        { userId: revoked.id, source: EntitlementSource.MANUAL, status: EntitlementStatus.REVOKED },
        { userId: lapsed.id, source: EntitlementSource.MANUAL, revokedAt: daysAgo(1) },
      ],
    })
    const report = await createHandheldReport(plain)
    await db.userSocPreference.create({ data: { userId: socOwner.id, socId: report.soc.id } })
    const users = [plain, entitled, revoked, lapsed, socOwner, moderator, admin]

    expect(names(users, await deliver({ audience: { kind: 'staff' } }))).toEqual([
      'admin',
      'moderator',
    ])
    expect(names(users, await deliver({ audience: { kind: 'entitled' } }, 1000))).toEqual([
      'entitled',
    ])
    expect(names(users, await deliver({ audience: { kind: 'all' } }, 1000))).toHaveLength(
      users.length,
    )
    expect(
      names(users, await deliver({ audience: { kind: 'soc', targetId: report.soc.id } }, 1000)),
    ).toEqual(['socOwner'])
  })

  it('writes an audience larger than a chunk in chunks, and a retried chunk writes nothing new', async () => {
    const [author, ...followers] = await createUsers('author', 'a', 'b', 'c', 'd', 'e')
    const report = await createHandheldReport(author)
    await db.gameFollow.createMany({
      data: followers.map((user) => ({ userId: user.id, gameId: report.game.id })),
    })
    const event = await createClaimedEvent(1)
    const draft = {
      ...announcementDraft(event.id, []),
      audience: { kind: 'game_followers', targetId: report.game.id },
    } as const
    const recipients = new NotificationRecipientRepository(db)
    let chunks = 0
    const beforeChunk = async () => {
      chunks += 1
    }

    expect(await recipients.insertInChunks(draft, 1, 2, beforeChunk)).toBe(5)
    expect(chunks).toBe(3)
    expect(await recipients.insertInChunks(draft, 1, 2, beforeChunk)).toBe(0)
    expect(
      await db.notification.count({ where: { userId: { in: followers.map((user) => user.id) } } }),
    ).toBe(5)
    expect(await new NotificationDeliveryRepository(db).countForEvent(event.id)).toBe(5)
  })
})

describe('outbox', () => {
  it('rolls the event back with the domain write', async () => {
    const [author, gina] = await createUsers('author', 'gina')
    const report = await createHandheldReport(author)
    await expect(
      db.$transaction(async (tx) => {
        await recordReportVoted(tx, {
          listingId: report.listing.id,
          listingType: 'handheld',
          userId: gina.id,
          action: 'created',
          value: true,
        })
        throw new Error('domain write failed')
      }),
    ).rejects.toThrow('domain write failed')
    expect(await db.notificationEvent.count({ where: { actorId: gina.id } })).toBe(0)
  })

  it('tells each follower and owner once per approved report and groups later reports', async () => {
    const [author, alice, bob] = await createUsers('author', 'alice', 'bob')
    const moderator = await createUser('moderator', Role.MODERATOR)
    const report = await createHandheldReport(author)
    await db.gameFollow.create({ data: { userId: alice.id, gameId: report.game.id } })
    await db.userDevicePreference.createMany({
      data: [alice, bob].map((user) => ({ userId: user.id, deviceId: report.device.id })),
    })

    await approve(report.listing.id, moderator)
    await drain()

    expect(await notificationsFor(author.id, NotificationType.LISTING_APPROVED)).toHaveLength(1)
    const aliceGame = await notificationsFor(alice.id, NotificationType.FOLLOWED_GAME_NEW_LISTING)
    expect(aliceGame).toHaveLength(1)
    expect(await notificationsFor(alice.id, NotificationType.NEW_DEVICE_LISTING)).toHaveLength(0)
    expect(await notificationsFor(bob.id, NotificationType.NEW_DEVICE_LISTING)).toHaveLength(1)
    expect(await notificationsFor(bob.id, NotificationType.FOLLOWED_GAME_NEW_LISTING)).toHaveLength(
      0,
    )

    const second = await createListing(author, {
      gameId: report.game.id,
      deviceId: report.device.id,
    })
    await approve(second.id, moderator)
    await drain()

    const grouped = await notificationsFor(alice.id, NotificationType.FOLLOWED_GAME_NEW_LISTING)
    expect(grouped).toHaveLength(1)
    expect(grouped[0]?.eventCount).toBe(2)
    expect(grouped[0]?.groupKey).toBe(`new-reports:game:${report.game.id}:handheld`)
    expect(await inboxItem(alice.id, grouped[0]?.id)).toMatchObject({
      title: '2 new Handheld Reports for Metroid Prime',
      message: '2 new Handheld Reports were approved for Metroid Prime, a game you follow.',
      actionUrl: `/games/${report.game.id}`,
    })
    expect(
      (await notificationsFor(bob.id, NotificationType.NEW_DEVICE_LISTING))[0]?.eventCount,
    ).toBe(2)
  })

  describe('a report approved more than once', () => {
    async function setup() {
      const [author, alice, bob] = await createUsers('author', 'alice', 'bob')
      const moderator = await createUser('moderator', Role.MODERATOR)
      const report = await createHandheldReport(author, ApprovalStatus.PENDING)
      await db.gameFollow.create({ data: { userId: alice.id, gameId: report.game.id } })
      await db.userDevicePreference.create({
        data: { userId: bob.id, deviceId: report.device.id },
      })
      async function decide(status: ApprovalStatus) {
        await db.$transaction(async (tx) => {
          await tx.listing.update({ where: { id: report.listing.id }, data: { status } })
          await recordReportDecision(tx, {
            reportType: 'handheld',
            reportId: report.listing.id,
            actorId: moderator.id,
            status,
            reason: status === ApprovalStatus.REJECTED ? 'Missing settings' : null,
          })
        })
      }
      async function publications() {
        return db.notificationEvent.findMany({
          where: { subjectId: report.listing.id, type: NotificationEventType.LISTING_PUBLISHED },
          orderBy: { createdAt: 'asc' },
          select: { id: true },
        })
      }
      async function claim() {
        return db.notificationSubjectFanout.findUnique({
          where: {
            subjectType_subjectId: {
              subjectType: NotificationSubjectType.LISTING,
              subjectId: report.listing.id,
            },
          },
          select: { eventId: true },
        })
      }
      // Approves the report and processes its publication with every bulk delivery failing, so
      // the event takes the claim and is rescheduled. Returns the event.
      async function publishWithFailingDelivery() {
        await decide(ApprovalStatus.APPROVED)
        const failing = vi
          .spyOn(NotificationRecipientRepository.prototype, 'insertInChunks')
          .mockRejectedValue(new Error('connection reset'))
        try {
          await drain()
        } finally {
          failing.mockRestore()
        }
        const [event] = await publications()
        if (!event) throw new Error('The approval recorded no publication')
        expect(await claim()).toEqual({ eventId: event.id })
        return event
      }
      async function newReportNotices() {
        return [
          ...(await notificationsFor(alice.id, NotificationType.FOLLOWED_GAME_NEW_LISTING)),
          ...(await notificationsFor(bob.id, NotificationType.NEW_DEVICE_LISTING)),
        ].map((row) => row.eventCount)
      }
      return {
        author,
        alice,
        bob,
        decide,
        publications,
        claim,
        publishWithFailingDelivery,
        newReportNotices,
      }
    }

    it('tells followers and owners once, and the author about every decision', async () => {
      const { author, alice, bob, decide, publications, claim } = await setup()

      await decide(ApprovalStatus.APPROVED)
      await drain()
      await db.notification.updateMany({ where: { userId: alice.id }, data: { isRead: true } })
      await decide(ApprovalStatus.REJECTED)
      await drain()
      await decide(ApprovalStatus.APPROVED)
      await drain()

      expect(await notificationsFor(author.id, NotificationType.LISTING_APPROVED)).toHaveLength(2)
      expect(await notificationsFor(author.id, NotificationType.LISTING_REJECTED)).toHaveLength(1)
      expect(
        await notificationsFor(alice.id, NotificationType.FOLLOWED_GAME_NEW_LISTING),
      ).toHaveLength(1)
      const device = await notificationsFor(bob.id, NotificationType.NEW_DEVICE_LISTING)
      expect(device.map((row) => row.eventCount)).toEqual([1])
      const [first, second] = await publications()
      expect(second).toBeDefined()
      expect(await claim()).toEqual({ eventId: first?.id })
    })

    it('notifies once when it was rejected again before the worker ran', async () => {
      const { alice, bob, decide, publications, claim } = await setup()

      await decide(ApprovalStatus.APPROVED)
      await decide(ApprovalStatus.REJECTED)
      await drain()
      expect(await claim()).toBeNull()
      expect(
        await notificationsFor(alice.id, NotificationType.FOLLOWED_GAME_NEW_LISTING),
      ).toHaveLength(0)

      await decide(ApprovalStatus.APPROVED)
      await drain()

      expect(
        await notificationsFor(alice.id, NotificationType.FOLLOWED_GAME_NEW_LISTING),
      ).toHaveLength(1)
      expect(await notificationsFor(bob.id, NotificationType.NEW_DEVICE_LISTING)).toHaveLength(1)
      const [, second] = await publications()
      expect(await claim()).toEqual({ eventId: second?.id })
    })

    it('lets a later approval notify when the claiming event failed its last attempt', async () => {
      const { decide, publications, claim, publishWithFailingDelivery, newReportNotices } =
        await setup()
      const first = await publishWithFailingDelivery()
      await db.notificationEvent.update({
        where: { id: first.id },
        data: { attempts: MAX_ATTEMPTS - 1, availableAt: daysAgo(1) },
      })
      const failing = vi
        .spyOn(NotificationRecipientRepository.prototype, 'insertInChunks')
        .mockRejectedValue(new Error('connection reset'))
      try {
        await drain()
      } finally {
        failing.mockRestore()
      }
      expect(
        await db.notificationEvent.findUniqueOrThrow({
          where: { id: first.id },
          select: { status: true, attempts: true },
        }),
      ).toEqual({ status: NotificationEventStatus.FAILED, attempts: MAX_ATTEMPTS })
      expect(await newReportNotices()).toEqual([])

      await decide(ApprovalStatus.REJECTED)
      await decide(ApprovalStatus.APPROVED)
      await drain()

      expect(await newReportNotices()).toEqual([1, 1])
      const [, second] = await publications()
      expect(await claim()).toEqual({ eventId: second?.id })
    })

    it('lets a later approval notify when the claiming event was abandoned on its last attempt', async () => {
      const { decide, publications, claim, publishWithFailingDelivery, newReportNotices } =
        await setup()
      const first = await publishWithFailingDelivery()
      // A worker crashed on the last attempt and its lease expired.
      await db.notificationEvent.update({
        where: { id: first.id },
        data: {
          status: NotificationEventStatus.PROCESSING,
          attempts: MAX_ATTEMPTS,
          lockedUntil: daysAgo(1),
        },
      })

      await decide(ApprovalStatus.REJECTED)
      await decide(ApprovalStatus.APPROVED)
      await drain()

      expect(
        (await db.notificationEvent.findUniqueOrThrow({ where: { id: first.id } })).status,
      ).toBe(NotificationEventStatus.FAILED)
      expect(await newReportNotices()).toEqual([1, 1])
      const [, second] = await publications()
      expect(await claim()).toEqual({ eventId: second?.id })
    })

    it('leaves the claim to an event another worker is still processing', async () => {
      const { decide, publications, claim, publishWithFailingDelivery, newReportNotices } =
        await setup()
      const first = await publishWithFailingDelivery()
      await db.notificationEvent.update({
        where: { id: first.id },
        data: {
          status: NotificationEventStatus.PROCESSING,
          attempts: 2,
          lockedUntil: daysAgo(-1),
        },
      })

      await decide(ApprovalStatus.REJECTED)
      await decide(ApprovalStatus.APPROVED)
      await drain()

      const [, second] = await publications()
      expect(
        (await db.notificationEvent.findUniqueOrThrow({ where: { id: second?.id } })).status,
      ).toBe(NotificationEventStatus.DONE)
      expect(await newReportNotices()).toEqual([])
      expect(await claim()).toEqual({ eventId: first.id })
    })
  })

  it('takes over only a claim whose event FAILED, and keeps it for a retry of the holder', async () => {
    const [author] = await createUsers('author')
    const fanouts = new NotificationFanoutRepository(db)
    const claimant = await createClaimedEvent(1)
    async function heldBy(holder: string) {
      const report = await createHandheldReport(author)
      await db.notificationSubjectFanout.create({
        data: {
          subjectType: NotificationSubjectType.LISTING,
          subjectId: report.listing.id,
          eventId: holder,
        },
      })
      const taken = await fanouts.claim(
        NotificationSubjectType.LISTING,
        report.listing.id,
        claimant.id,
      )
      const stored = await db.notificationSubjectFanout.findFirstOrThrow({
        where: { subjectId: report.listing.id },
        select: { eventId: true },
      })
      return { taken, holder: stored.eventId }
    }
    const pending = await createClaimedEvent(1)
    await db.notificationEvent.update({
      where: { id: pending.id },
      data: {
        status: NotificationEventStatus.PENDING,
        lockedUntil: null,
        availableAt: daysAgo(-1),
      },
    })
    const processing = await createClaimedEvent(1)
    const done = await createProcessedEvent(NotificationEventStatus.DONE, new Date())
    const failed = await createProcessedEvent(NotificationEventStatus.FAILED, new Date())
    const pruned = nextId()

    expect(await heldBy(pending.id)).toEqual({ taken: false, holder: pending.id })
    expect(await heldBy(processing.id)).toEqual({ taken: false, holder: processing.id })
    expect(await heldBy(done.id)).toEqual({ taken: false, holder: done.id })
    expect(await heldBy(pruned)).toEqual({ taken: false, holder: pruned })
    expect(await heldBy(failed.id)).toEqual({ taken: true, holder: claimant.id })
    expect(await heldBy(claimant.id)).toEqual({ taken: true, holder: claimant.id })
  })

  it('finishes the fan-out when the event holding the claim is retried after a crash mid-chunk', async () => {
    const [author, ...followers] = await createUsers('author', 'a', 'b', 'c', 'd')
    const moderator = await createUser('moderator', Role.MODERATOR)
    const report = await createHandheldReport(author)
    await db.gameFollow.createMany({
      data: followers.map((user) => ({ userId: user.id, gameId: report.game.id })),
    })
    const followerIds = followers.map((user) => user.id)
    const notices = () =>
      db.notification.findMany({
        where: { userId: { in: followerIds }, type: NotificationType.FOLLOWED_GAME_NEW_LISTING },
        select: { eventCount: true },
      })
    const original = NotificationRecipientRepository.prototype.insertInChunks
    let chunks = 0
    // The first attempt writes one chunk of 2 followers, then the worker crashes.
    const crash = vi
      .spyOn(NotificationRecipientRepository.prototype, 'insertInChunks')
      .mockImplementationOnce(function (
        this: NotificationRecipientRepository,
        draft: NotificationDraft,
        attempts: number,
      ) {
        return original.call(this, draft, attempts, 2, async () => {
          chunks += 1
          if (chunks === 2) throw new Error('worker crashed')
        })
      })
    try {
      await approve(report.listing.id, moderator)
      await drain()
    } finally {
      crash.mockRestore()
    }
    const event = await db.notificationEvent.findFirstOrThrow({
      where: { subjectId: report.listing.id, type: NotificationEventType.LISTING_PUBLISHED },
      select: { id: true, status: true },
    })
    expect(event.status).toBe(NotificationEventStatus.PENDING)
    expect(await notices()).toHaveLength(2)

    await db.notificationEvent.update({
      where: { id: event.id },
      data: { availableAt: daysAgo(1) },
    })
    await drain()

    expect(
      await db.notificationEvent.findUniqueOrThrow({
        where: { id: event.id },
        select: { status: true, attempts: true },
      }),
    ).toEqual({ status: NotificationEventStatus.DONE, attempts: 2 })
    expect((await notices()).map((row) => row.eventCount)).toEqual([1, 1, 1, 1])
    expect(
      await db.notificationSubjectFanout.findMany({
        where: { subjectId: report.listing.id },
        select: { eventId: true },
      }),
    ).toEqual([{ eventId: event.id }])
  })
})

describe('worker', () => {
  async function pendingVote() {
    const [author, voter] = await createUsers('author', 'voter')
    const report = await createHandheldReport(author)
    await vote(voter.id, report.listing.id)
    const event = await db.notificationEvent.findFirstOrThrow({ where: { actorId: voter.id } })
    return { author, voter, report, event }
  }

  it('skips rows locked by another worker, reclaims expired leases and fences stale writes', async () => {
    const { event: pending } = await pendingVote()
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

  it('claims a rescheduled event only once it is due again', async () => {
    const { event: pending } = await pendingVote()
    const events = new NotificationEventRepository(db)
    const [claimed] = (await events.claim(claimArgs())).filter((event) => event.id === pending.id)
    expect(claimed?.attempts).toBe(1)

    const before = Date.now()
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

  it('retries an event whose delivery failed and delivers it on the next attempt', async () => {
    const { author, event } = await pendingVote()
    const plan = vi
      .spyOn(NotificationRecipientsService.prototype, 'plan')
      .mockRejectedValueOnce(new Error('connection reset'))
    try {
      await drain()
    } finally {
      plan.mockRestore()
    }
    expect(
      await db.notificationEvent.findUniqueOrThrow({
        where: { id: event.id },
        select: { status: true, attempts: true, lastError: true },
      }),
    ).toEqual({
      status: NotificationEventStatus.PENDING,
      attempts: 1,
      lastError: 'connection reset',
    })
    expect(await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)).toHaveLength(0)

    await db.notificationEvent.update({
      where: { id: event.id },
      data: { availableAt: daysAgo(1) },
    })
    await drain()

    expect(
      await db.notificationEvent.findUniqueOrThrow({
        where: { id: event.id },
        select: { status: true, attempts: true, recipientCount: true },
      }),
    ).toEqual({ status: NotificationEventStatus.DONE, attempts: 2, recipientCount: 1 })
    expect(await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)).toHaveLength(1)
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
      await waitUntilBlockedBy(pid)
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

  it('clears the delivery records once the worker completes an event', async () => {
    const { event } = await pendingVote()
    await drain()

    expect(
      await db.notificationEvent.findUniqueOrThrow({
        where: { id: event.id },
        select: { status: true, recipientCount: true },
      }),
    ).toEqual({ status: NotificationEventStatus.DONE, recipientCount: 1 })
    expect(await new NotificationDeliveryRepository(db).countForEvent(event.id)).toBe(0)
  })

  it('only claims event types this build knows', async () => {
    const { event: pending } = await pendingVote()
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
      await waitUntilBlockedBy(pid)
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
})
