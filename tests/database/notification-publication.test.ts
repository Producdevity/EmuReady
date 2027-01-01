import { describe, expect, it, vi } from 'vitest'
import { NotificationFanoutRepository } from '@/features/notifications/server/recipients/notification-fanout.repository'
import {
  type NotificationDraft,
  NotificationRecipientRepository,
} from '@/features/notifications/server/recipients/notification-recipient.repository'
import { MAX_ATTEMPTS } from '@/features/notifications/server/worker/notification.worker'
import { recordReportDecision } from '@/server/notifications/events/report-events'
import {
  ApprovalStatus,
  NotificationEventStatus,
  NotificationEventType,
  NotificationSubjectType,
  NotificationType,
  Role,
} from '@orm/client'
import {
  db,
  nextId,
  daysAgo,
  createUser,
  createUsers,
  turnOn,
  createHandheldReport,
  createListing,
  drain,
  notificationsFor,
  inboxItem,
  approve,
  createClaimedEvent,
  createProcessedEvent,
  setupNotificationDatabase,
} from './notifications.fixtures'

setupNotificationDatabase()

describe('publishing a report', () => {
  it('tells each follower and owner once per approved report and groups later reports', async () => {
    const [author, alice, bob] = await createUsers('author', 'alice', 'bob')
    const moderator = await createUser('moderator', Role.MODERATOR)
    const report = await createHandheldReport(author)
    await db.gameFollow.create({ data: { userId: alice.id, gameId: report.game.id } })
    await db.userDevicePreference.createMany({
      data: [alice, bob].map((user) => ({ userId: user.id, deviceId: report.device.id })),
    })
    await turnOn(alice, NotificationType.NEW_DEVICE_LISTING)
    await turnOn(bob, NotificationType.NEW_DEVICE_LISTING)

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
      await turnOn(bob, NotificationType.NEW_DEVICE_LISTING)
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
      const published = await publications()
      expect(published).toHaveLength(2)
      expect(await claim()).toEqual({ eventId: published[0].id })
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
      const { decide, publications, claim, newReportNotices } = await setup()
      await decide(ApprovalStatus.APPROVED)
      const [first] = await publications()
      await db.notificationEvent.update({
        where: { id: first?.id },
        data: { attempts: MAX_ATTEMPTS - 1 },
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
        (await db.notificationEvent.findUniqueOrThrow({ where: { id: first?.id } })).status,
      ).toBe(NotificationEventStatus.FAILED)
      expect(await claim()).toEqual({ eventId: first?.id })
      expect(await newReportNotices()).toEqual([])

      await decide(ApprovalStatus.REJECTED)
      await decide(ApprovalStatus.APPROVED)
      await drain()

      expect(await newReportNotices()).toEqual([1, 1])
      const [, second] = await publications()
      expect(await claim()).toEqual({ eventId: second?.id })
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
    let chunks = 0
    const insertInChunks = vi.spyOn(NotificationRecipientRepository.prototype, 'insertInChunks')
    // The first attempt writes one chunk of 2 followers, then the worker crashes. The once-
    // implementation is consumed on entry, so the inner call reaches the real method.
    const crash = insertInChunks.mockImplementationOnce(function (
      this: NotificationRecipientRepository,
      draft: NotificationDraft,
      attempts: number,
    ) {
      return insertInChunks.call(this, draft, attempts, 2, async () => {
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
