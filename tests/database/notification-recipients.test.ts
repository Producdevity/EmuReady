import { describe, expect, it } from 'vitest'
import { NotificationDeliveryRepository } from '@/features/notifications/server/recipients/notification-delivery.repository'
import { NotificationRecipientRepository } from '@/features/notifications/server/recipients/notification-recipient.repository'
import { NotificationRecipientsService } from '@/features/notifications/server/recipients/notification-recipients.service'
import {
  EntitlementSource,
  EntitlementStatus,
  NotificationEventType,
  NotificationType,
  Role,
} from '@orm/client'
import {
  db,
  daysAgo,
  createUser,
  createUsers,
  turnOn,
  createHandheldReport,
  createPcReport,
  drain,
  vote,
  notificationsFor,
  actorIds,
  createClaimedEvent,
  deliver,
  names,
  setupNotificationDatabase,
  announcementDraft,
} from './notifications.fixtures'

setupNotificationDatabase()

describe('recipient filters', () => {
  it('skips the actor, a voter the author blocked, and a banned author', async () => {
    const [author, blocked, carol, bannedAuthor] = await createUsers(
      'author',
      'blocked',
      'carol',
      'banned',
    )
    await db.userBlock.create({ data: { blockerId: author.id, blockedId: blocked.id } })
    await db.userBan.create({ data: { userId: bannedAuthor.id, reason: 'test' } })
    await turnOn(author, NotificationType.LISTING_VOTE_DOWN)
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

  it('leaves the off-by-default types to the users who turned them on', async () => {
    const [unset, enabled] = await createUsers('unset', 'enabled')
    const users = [unset, enabled]
    const offByDefault = [
      NotificationType.NEW_DEVICE_LISTING,
      NotificationType.NEW_SOC_LISTING,
      NotificationType.LISTING_VOTE_DOWN,
      NotificationType.COMMENT_DOWNVOTED,
    ]
    await turnOn(enabled, ...offByDefault)
    const audience = { kind: 'users', userIds: users.map((user) => user.id) } as const

    for (const type of offByDefault) {
      expect(names(users, await deliver({ audience, type }))).toEqual(['enabled'])
    }
    expect(
      names(users, await deliver({ audience, type: NotificationType.LISTING_VOTE_UP })),
    ).toEqual(['enabled', 'unset'])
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
