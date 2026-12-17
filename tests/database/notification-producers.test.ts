import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createReportCommentService } from '@/features/reports/comments/server/report-comment.service'
import { ReportCreateRepository } from '@/features/reports/create/server/report-create.repository'
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import {
  recordCommentCreated,
  recordCommentVoted,
} from '@/server/notifications/events/comment-events'
import { ReportModerationService } from '@/server/services/report-moderation.service'
import { withTrustScoreTransaction } from '@/server/services/trust-score-transaction.service'
import { liftActiveUserBan } from '@/server/services/user-ban-lift.service'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationType,
  PcOs,
  ReportReason,
  ReportStatus,
  Role,
  type User,
} from '@orm/client'
import {
  db,
  createUser,
  createUsers,
  turnOn,
  catalog,
  createHardware,
  createHandheldReport,
  createPcReport,
  drain,
  voteInOrder,
  notificationsFor,
  inboxItem,
  setupNotificationDatabase,
} from './notifications.fixtures'

setupNotificationDatabase()

describe('PC Reports', () => {
  it('notifies the author of votes and comments on a PC Report', async () => {
    const [author, alice, bob] = await createUsers('author', 'alice', 'bob')
    const report = await createPcReport(author)
    await voteInOrder(report.pcListing.id, [alice, bob], 'pc')
    const comment = await createReportCommentService(db, 'pc', createUserBlockService(db)).create({
      reportId: report.pcListing.id,
      content: 'Runs well at 4K with the shader cache enabled',
      userId: alice.id,
      challengeMode: 'block',
    })
    await drain()

    const [votes] = await notificationsFor(author.id, NotificationType.LISTING_VOTE_UP)
    expect(votes?.groupKey).toContain(report.pcListing.id)
    expect(await inboxItem(author.id, votes?.id)).toMatchObject({
      title: '2 people upvoted your PC Report',
      message: expect.stringMatching(
        /^bob and 1 other person upvoted your PC Report for Metroid Prime on .*Ryzen 7 7800X3D \/ integrated graphics/,
      ),
    })
    const [commented] = await notificationsFor(author.id, NotificationType.LISTING_COMMENT)
    expect((await inboxItem(author.id, commented?.id))?.message).toMatch(
      /^alice commented on your PC Report for Metroid Prime/,
    )

    await createReportCommentService(db, 'pc', createUserBlockService(db)).create({
      reportId: report.pcListing.id,
      content: 'Which driver version did you use?',
      userId: bob.id,
      parentId: comment.id,
      challengeMode: 'block',
    })
    await drain()
    const [reply] = await notificationsFor(alice.id, NotificationType.COMMENT_REPLY)
    expect((await inboxItem(alice.id, reply?.id))?.message).toMatch(/^bob replied to your comment/)
  })
})

describe('comments', () => {
  it('tells nobody about votes and replies on a comment deleted before the worker ran', async () => {
    const [author, commenter, voter] = await createUsers('author', 'commenter', 'voter')
    const report = await createHandheldReport(author)
    const comment = await createReportCommentService(
      db,
      'handheld',
      createUserBlockService(db),
    ).create({
      reportId: report.listing.id,
      content: 'Runs well with the Vulkan backend',
      userId: commenter.id,
      challengeMode: 'block',
    })
    await drain()
    await db.$transaction((tx) =>
      recordCommentVoted(tx, {
        listingType: 'handheld',
        commentId: comment.id,
        userId: voter.id,
        action: 'created',
        value: true,
      }),
    )
    await db.$transaction((tx) =>
      recordCommentCreated(tx, {
        listingType: 'handheld',
        reportId: report.listing.id,
        commentId: randomUUID(),
        parentId: comment.id,
        userId: voter.id,
      }),
    )
    await db.comment.update({ where: { id: comment.id }, data: { deletedAt: new Date() } })
    await drain()

    expect(await notificationsFor(commenter.id, NotificationType.COMMENT_UPVOTED)).toEqual([])
    expect(await notificationsFor(commenter.id, NotificationType.COMMENT_REPLY)).toEqual([])
  })
})

describe('producers', () => {
  async function createAudience(hardware: Awaited<ReturnType<typeof createHardware>>) {
    const [follower, deviceOwner, socOwner] = await createUsers(
      'follower',
      'deviceOwner',
      'socOwner',
    )
    await db.gameFollow.create({ data: { userId: follower.id, gameId: hardware.game.id } })
    await db.userDevicePreference.create({
      data: { userId: deviceOwner.id, deviceId: hardware.device.id },
    })
    await db.userSocPreference.create({ data: { userId: socOwner.id, socId: hardware.soc.id } })
    await turnOn(deviceOwner, NotificationType.NEW_DEVICE_LISTING)
    await turnOn(socOwner, NotificationType.NEW_SOC_LISTING)
    return { follower, deviceOwner, socOwner }
  }

  async function createTrustedUser(name: string) {
    const user = await createUser(name)
    return db.user.update({ where: { id: user.id }, data: { trustScore: 1_000_000 } })
  }

  function createHandheld(author: User, hardware: Awaited<ReturnType<typeof createHardware>>) {
    return new ReportCreateRepository(db).create({
      reportType: 'handheld',
      author,
      report: {
        gameId: hardware.game.id,
        deviceId: hardware.device.id,
        emulatorId: catalog().emulator.id,
        performanceId: catalog().performance.id,
      },
    })
  }

  function createPc(
    author: User,
    gameId: string,
    customFieldValues?: { customFieldDefinitionId: string; value: unknown }[],
  ) {
    return new ReportCreateRepository(db).create({
      reportType: 'pc',
      author,
      report: {
        gameId,
        cpuId: catalog().cpu.id,
        emulatorId: catalog().emulator.id,
        performanceId: catalog().performance.id,
        memorySize: 32,
        os: PcOs.WINDOWS,
        osVersion: '11',
        customFieldValues,
      },
    })
  }

  function eventsAbout(subjectId: string) {
    return db.notificationEvent.findMany({
      where: { subjectId },
      select: { type: true, actorId: true, params: true },
    })
  }

  it('tells followers and owners about a report approved on creation, but not its author', async () => {
    const author = await createTrustedUser('author')
    const hardware = await createHardware()
    const audience = await createAudience(hardware)

    const listing = await createHandheld(author, hardware)

    expect(listing.status).toBe(ApprovalStatus.APPROVED)
    expect(await eventsAbout(listing.id)).toEqual([
      { type: NotificationEventType.LISTING_PUBLISHED, actorId: author.id, params: {} },
    ])
    await drain()
    expect(await notificationsFor(author.id, NotificationType.LISTING_APPROVED)).toHaveLength(0)
    expect(
      await notificationsFor(audience.follower.id, NotificationType.FOLLOWED_GAME_NEW_LISTING),
    ).toHaveLength(1)
    expect(
      await notificationsFor(audience.deviceOwner.id, NotificationType.NEW_DEVICE_LISTING),
    ).toHaveLength(1)
    expect(
      await notificationsFor(audience.socOwner.id, NotificationType.NEW_SOC_LISTING),
    ).toHaveLength(1)
  })

  it('tells game followers about a PC Report an Author creates', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const hardware = await createHardware()
    const audience = await createAudience(hardware)

    const pcListing = await createPc(author, hardware.game.id)

    expect(await eventsAbout(pcListing.id)).toEqual([
      { type: NotificationEventType.LISTING_PUBLISHED, actorId: author.id, params: {} },
    ])
    await drain()
    expect(await notificationsFor(author.id, NotificationType.LISTING_APPROVED)).toHaveLength(0)
    expect(
      await notificationsFor(audience.follower.id, NotificationType.FOLLOWED_GAME_NEW_PC_LISTING),
    ).toHaveLength(1)
  })

  it('records nothing for a pending report or a PC Report whose custom fields fail', async () => {
    const [newcomer] = await createUsers('newcomer')
    const author = await createUser('author', Role.AUTHOR)
    const hardware = await createHardware()

    const pending = await createHandheld(newcomer, hardware)
    expect(pending.status).toBe(ApprovalStatus.PENDING)
    expect(await eventsAbout(pending.id)).toEqual([])

    await expect(
      createPc(author, hardware.game.id, [
        { customFieldDefinitionId: randomUUID(), value: 'missing definition' },
      ]),
    ).rejects.toThrow()
    expect(await db.pcListing.count({ where: { authorId: author.id } })).toBe(0)
    expect(await db.notificationEvent.count({ where: { actorId: author.id } })).toBe(0)
  })

  it('tells nobody about a banned author’s report approved on creation', async () => {
    const author = await createTrustedUser('author')
    await db.userBan.create({ data: { userId: author.id, reason: 'test' } })
    const hardware = await createHardware()
    const audience = await createAudience(hardware)

    await createHandheld(author, hardware)
    await drain()

    expect(
      await notificationsFor(audience.follower.id, NotificationType.FOLLOWED_GAME_NEW_LISTING),
    ).toHaveLength(0)
    expect(
      await notificationsFor(audience.deviceOwner.id, NotificationType.NEW_DEVICE_LISTING),
    ).toHaveLength(0)
    expect(
      await notificationsFor(audience.socOwner.id, NotificationType.NEW_SOC_LISTING),
    ).toHaveLength(0)
  })

  it('rejects approved content when its abuse report is resolved, once', async () => {
    const [author, reporter, pcReporter] = await createUsers('author', 'reporter', 'pcReporter')
    const moderator = await createUser('moderator', Role.MODERATOR)
    const handheld = await createHandheldReport(author)
    const pc = await createPcReport(author)
    const listingReport = await db.listingReport.create({
      data: {
        listingId: handheld.listing.id,
        reportedById: reporter.id,
        reason: ReportReason.SPAM,
      },
    })
    const pcListingReport = await db.pcListingReport.create({
      data: {
        pcListingId: pc.pcListing.id,
        reportedById: pcReporter.id,
        reason: ReportReason.SPAM,
      },
    })
    const moderation = new ReportModerationService(db)

    await moderation.updateListingReportStatus({
      id: listingReport.id,
      status: ReportStatus.RESOLVED,
      reviewNotes: 'Wrong game',
      reviewerId: moderator.id,
    })
    await moderation.updatePcListingReportStatus({
      reportId: pcListingReport.id,
      status: ReportStatus.RESOLVED,
      reviewerId: moderator.id,
    })
    await expect(
      moderation.updateListingReportStatus({
        id: listingReport.id,
        status: ReportStatus.DISMISSED,
        reviewerId: moderator.id,
      }),
    ).rejects.toThrow()

    // Events of one transaction share a timestamp, so they are compared as sets.
    expect((await eventsAbout(handheld.listing.id)).map((event) => event.type).sort()).toEqual(
      [NotificationEventType.ABUSE_REPORT_RESOLVED, NotificationEventType.LISTING_REJECTED].sort(),
    )
    const pcEvents = await eventsAbout(pc.pcListing.id)
    expect(
      pcEvents.find((event) => event.type === NotificationEventType.LISTING_REJECTED)?.params,
    ).toEqual({ reason: 'Rejected due to confirmed content report' })
    await drain()
    const rejected = await notificationsFor(author.id, NotificationType.LISTING_REJECTED)
    expect(rejected.map((row) => row.params)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ reason: 'Wrong game' }),
        expect.objectContaining({ reason: 'Rejected due to confirmed content report' }),
      ]),
    )
    expect(rejected).toHaveLength(2)
    expect(
      await notificationsFor(reporter.id, NotificationType.REPORT_STATUS_CHANGED),
    ).toHaveLength(1)
    expect(
      await notificationsFor(pcReporter.id, NotificationType.REPORT_STATUS_CHANGED),
    ).toHaveLength(1)
  })

  it('records one unban when a ban is lifted twice', async () => {
    const [banned] = await createUsers('banned')
    const admin = await createUser('admin', Role.ADMIN)
    const ban = await db.userBan.create({ data: { userId: banned.id, reason: 'test' } })
    const lift = () =>
      withTrustScoreTransaction(db, (tx) => liftActiveUserBan(tx, { ban, actorId: admin.id }))

    expect(await lift()).not.toBeNull()
    expect(await lift()).toBeNull()
    expect(
      await db.notificationEvent.count({
        where: { type: NotificationEventType.USER_UNBANNED, subjectId: banned.id },
      }),
    ).toBe(1)
  })
})
