import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DeliveryChannel,
  NotificationCategory,
  NotificationDeliveryStatus,
  NotificationType,
  ReportReason,
  Role,
} from '@orm/client'
import { NOTIFICATION_EVENTS } from './eventEmitter'
import type { NotificationEventData } from './eventEmitter'
import type { NotificationService } from './service'
import type { NotificationData } from './types'

interface NotificationContext {
  pcListingId?: string
  listingId?: string
  listingTitle?: string
  gameTitle?: string
  gameId?: string
  deviceName?: string
  pcHardwareName?: string
  emulatorName?: string
}

interface NotificationServiceInternals {
  getUsersForEvent(eventData: NotificationEventData): Promise<string[]>
  handleNotificationEvent(eventData: NotificationEventData): Promise<void>
  notifyMatchingHardwareUsers(
    eventData: NotificationEventData,
    alreadyNotifiedIds: string[],
  ): Promise<void>
  notifyGameFollowers(
    eventData: NotificationEventData,
    alreadyNotifiedIds: string[],
    type: 'listing' | 'pcListing',
  ): Promise<void>
  mapEventToNotificationType(eventType: string): NotificationType | null
  enrichContextWithData(
    eventData: NotificationEventData,
    notificationType: NotificationType,
  ): Promise<NotificationContext>
}

interface ListingMockOptions {
  id?: string
  authorId?: string
  deviceId?: string
  gameId?: string
  gameTitle?: string
  deviceModelName?: string
  deviceBrandName?: string
  socId?: string | null
  emulatorId?: string
  emulatorName?: string
}

function getNotificationServiceInternals(
  service: NotificationService,
): NotificationServiceInternals {
  return service as unknown as NotificationServiceInternals
}

vi.mock('@orm/client', async () => {
  const actual = await import('@orm/client')
  return {
    ...actual,
    Prisma: {
      ...actual.Prisma,
      QueryMode: { insensitive: 'insensitive' },
      SortOrder: { asc: 'asc', desc: 'desc' },
    },
  }
})

const mockPrisma = {
  listing: { findUnique: vi.fn() },
  pcListing: { findUnique: vi.fn() },
  user: { findUnique: vi.fn(), findMany: vi.fn() },
  comment: { findUnique: vi.fn() },
  pcListingComment: { findUnique: vi.fn() },
  notification: {
    create: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
  },
  userBan: { findMany: vi.fn() },
  userBlock: { findMany: vi.fn() },
  device: { findUnique: vi.fn() },
  soC: { findUnique: vi.fn() },
  emulator: { findUnique: vi.fn() },
  game: { findUnique: vi.fn() },
  gameFollow: { findMany: vi.fn(), count: vi.fn() },
}

vi.mock('@/server/db', () => ({ prisma: mockPrisma }))

vi.mock('@/server/notifications/analyticsService', () => ({
  notificationAnalyticsService: { clearCache: vi.fn() },
}))

vi.mock('@/server/notifications/batchingService', () => ({
  notificationBatchingService: {
    scheduleNotification: mockScheduleNotification,
  },
}))

vi.mock('@/server/notifications/rateLimitService', () => ({
  notificationRateLimitService: {
    checkRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
    recordNotification: vi.fn(),
  },
}))

vi.mock('@/server/notifications/emailService', () => ({
  createEmailService: vi.fn().mockReturnValue({
    sendNotificationEmail: mockSendNotificationEmail,
  }),
}))

vi.mock('@/lib/logger', () => ({
  logger: { log: vi.fn(), error: vi.fn() },
}))

const { mockIterateFollowerUserIds, mockScheduleNotification, mockSendNotificationEmail } =
  vi.hoisted(() => ({
    mockIterateFollowerUserIds: vi.fn(),
    mockScheduleNotification: vi
      .fn<(data: NotificationData, scheduledFor?: Date, maxAttempts?: number) => string>()
      .mockReturnValue('batch-id-1'),
    mockSendNotificationEmail: vi
      .fn<(email: string, data: NotificationData) => Promise<{ success: boolean }>>()
      .mockResolvedValue({ success: true }),
  }))
vi.mock('@/server/repositories/game-follow.repository', () => {
  class MockGameFollowRepository {
    iterateFollowerUserIds = mockIterateFollowerUserIds
  }
  return { GameFollowRepository: MockGameFollowRepository }
})

vi.mock('@/server/repositories/notification-preferences.repository', () => ({
  NotificationPreferencesRepository: vi
    .fn()
    .mockImplementation(function MockNotificationPreferencesRepository() {
      return {
        getByType: vi.fn().mockResolvedValue(null),
        getListingPreference: vi.fn().mockResolvedValue(null),
      }
    }),
}))

function resetMocks() {
  for (const model of Object.values(mockPrisma)) {
    for (const fn of Object.values(model)) {
      ;(fn as ReturnType<typeof vi.fn>).mockReset()
    }
  }
  mockIterateFollowerUserIds.mockReset()
  mockScheduleNotification.mockClear()
  mockSendNotificationEmail.mockReset()
  mockSendNotificationEmail.mockResolvedValue({ success: true })
  mockPrisma.userBan.findMany.mockResolvedValue([])
  mockPrisma.userBlock.findMany.mockResolvedValue([])
  mockPrisma.notification.findFirst.mockResolvedValue(null)
  mockPrisma.notification.findMany.mockResolvedValue([])
  mockPrisma.notification.count.mockResolvedValue(0)
}

function makeEvent(overrides: Partial<NotificationEventData> = {}): NotificationEventData {
  return {
    eventType: NOTIFICATION_EVENTS.LISTING_APPROVED,
    entityType: 'listing',
    entityId: 'listing-1',
    triggeredBy: 'admin-1',
    payload: { listingId: 'listing-1' },
    ...overrides,
  }
}

function makeListingRecord(options: ListingMockOptions = {}) {
  const id = options.id ?? 'listing-1'
  const deviceId = options.deviceId ?? 'device-1'
  const gameId = options.gameId ?? 'game-1'
  const gameTitle = options.gameTitle ?? 'Test Game'
  const emulatorId = options.emulatorId ?? 'emu-1'
  const emulatorName = options.emulatorName ?? 'Emu'

  return {
    id,
    authorId: options.authorId ?? 'author-1',
    deviceId,
    game: { id: gameId, title: gameTitle },
    device: {
      id: deviceId,
      modelName: options.deviceModelName ?? 'RP4',
      brand: { name: options.deviceBrandName ?? 'Retroid' },
      socId: options.socId ?? null,
    },
    emulator: { id: emulatorId, name: emulatorName },
  }
}

function makePcListingRecord(
  options: { authorId?: string; gameId?: string; gameTitle?: string; hasGpu?: boolean } = {},
) {
  return {
    authorId: options.authorId ?? 'pc-author-1',
    game: { id: options.gameId ?? 'game-1', title: options.gameTitle ?? 'PC Game' },
    cpu: { modelName: 'Ryzen 7 7800X3D', brand: { name: 'AMD' } },
    gpu: options.hasGpu === false ? null : { modelName: 'RTX 4070', brand: { name: 'NVIDIA' } },
    emulator: { id: 'emu-pc-1', name: 'RPCS3' },
  }
}

function mockGameFollowIterator(userIds: string[]) {
  mockIterateFollowerUserIds.mockImplementation(async function* () {
    yield userIds
  })
}

function getScheduledUserIds(): string[] {
  return mockScheduleNotification.mock.calls.map((call) => call[0].userId)
}

describe('NotificationService', () => {
  let service: NotificationService
  let serviceInternals: NotificationServiceInternals
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(async () => {
    resetMocks()
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { NotificationService } = await import('./service')
    service = new NotificationService()
    serviceInternals = getNotificationServiceInternals(service)
  })

  afterEach(() => {
    expect(consoleErrorSpy).not.toHaveBeenCalled()
    consoleErrorSpy.mockRestore()
    vi.clearAllMocks()
  })

  describe('getUsersForEvent', () => {
    it.each([
      NOTIFICATION_EVENTS.LISTING_COMMENTED,
      NOTIFICATION_EVENTS.LISTING_VOTED,
      NOTIFICATION_EVENTS.LISTING_VERIFIED,
      NOTIFICATION_EVENTS.LISTING_APPROVED,
      NOTIFICATION_EVENTS.LISTING_REJECTED,
      NOTIFICATION_EVENTS.PC_LISTING_APPROVED,
      NOTIFICATION_EVENTS.PC_LISTING_REJECTED,
    ])('does not target an anonymized report author for %s', async (eventType) => {
      mockPrisma.listing.findUnique.mockResolvedValue({ ...makeListingRecord(), authorId: null })
      mockPrisma.pcListing.findUnique.mockResolvedValue({ authorId: null })
      expect(
        await serviceInternals.getUsersForEvent(
          makeEvent({
            eventType,
            payload: { listingId: 'listing-1', pcListingId: 'pc-listing-1' },
          }),
        ),
      ).toEqual([])
    })

    it.each([NOTIFICATION_EVENTS.LISTING_VOTED, NOTIFICATION_EVENTS.LISTING_COMMENTED])(
      'routes PC engagement event %s to its report author',
      async (eventType) => {
        mockPrisma.pcListing.findUnique.mockResolvedValue({ authorId: 'pc-author-1' })

        const users = await serviceInternals.getUsersForEvent(
          makeEvent({
            eventType,
            entityType: 'pcListing',
            entityId: 'pc-listing-1',
            triggeredBy: 'voter-1',
            payload: { pcListingId: 'pc-listing-1', voteValue: true },
          }),
        )

        expect(users).toEqual(['pc-author-1'])
        expect(mockPrisma.pcListing.findUnique).toHaveBeenCalledWith({
          where: { id: 'pc-listing-1' },
          select: { authorId: true },
        })
        expect(mockPrisma.listing.findUnique).not.toHaveBeenCalled()
      },
    )

    it('excludes the actor from PC engagement recipients', async () => {
      mockPrisma.pcListing.findUnique.mockResolvedValue({ authorId: 'voter-1' })

      const users = await serviceInternals.getUsersForEvent(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.LISTING_VOTED,
          entityType: 'pcListing',
          triggeredBy: 'voter-1',
          payload: { pcListingId: 'pc-listing-1' },
        }),
      )

      expect(users).toEqual([])
    })

    it('listing.approved returns the listing author', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(makeListingRecord())

      const users = await serviceInternals.getUsersForEvent(makeEvent())
      expect(users).toContain('author-1')
    })

    it('pcListing.approved returns the PC listing author', async () => {
      mockPrisma.pcListing.findUnique.mockResolvedValue({ authorId: 'pc-author-1' })

      const event = makeEvent({
        eventType: NOTIFICATION_EVENTS.PC_LISTING_APPROVED,
        entityType: 'pcListing',
        entityId: 'pc-listing-1',
        payload: { pcListingId: 'pc-listing-1' },
      })

      const users = await serviceInternals.getUsersForEvent(event)
      expect(users).toContain('pc-author-1')
    })

    it('pcListing.rejected returns the PC listing author', async () => {
      mockPrisma.pcListing.findUnique.mockResolvedValue({ authorId: 'pc-author-1' })

      const event = makeEvent({
        eventType: NOTIFICATION_EVENTS.PC_LISTING_REJECTED,
        entityType: 'pcListing',
        entityId: 'pc-listing-1',
        payload: { pcListingId: 'pc-listing-1' },
      })

      const users = await serviceInternals.getUsersForEvent(event)
      expect(users).toContain('pc-author-1')
    })

    it('report.created returns moderator and higher users except the reporter', async () => {
      mockPrisma.user.findMany.mockResolvedValue([
        { id: 'moderator-1' },
        { id: 'admin-1' },
        { id: 'super-admin-1' },
        { id: 'reporter-1' },
      ])

      const users = await serviceInternals.getUsersForEvent(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.REPORT_CREATED,
          entityType: 'listingReport',
          entityId: 'report-1',
          triggeredBy: 'reporter-1',
          payload: { reportId: 'report-1', listingId: 'listing-1' },
        }),
      )

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        where: { role: { in: [Role.MODERATOR, Role.ADMIN, Role.SUPER_ADMIN] } },
        select: { id: true },
      })
      expect(users).toEqual(['moderator-1', 'admin-1', 'super-admin-1'])
    })

    it('excludes the actor from recipients', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(makeListingRecord({ authorId: 'admin-1' }))

      const users = await serviceInternals.getUsersForEvent(makeEvent({ triggeredBy: 'admin-1' }))
      expect(users).not.toContain('admin-1')
    })

    it('filters out banned users', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(
        makeListingRecord({ authorId: 'banned-author' }),
      )
      mockPrisma.userBan.findMany.mockResolvedValue([{ userId: 'banned-author' }])

      const users = await serviceInternals.getUsersForEvent(makeEvent())
      expect(users).not.toContain('banned-author')
    })

    it('delivers moderation notifications to an author who blocked the moderator', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(makeListingRecord({ authorId: 'blocker' }))
      mockPrisma.userBlock.findMany.mockResolvedValue([
        { blockerId: 'blocker', blockedId: 'admin-1' },
      ])

      const users = await serviceInternals.getUsersForEvent(makeEvent({ triggeredBy: 'admin-1' }))

      expect(users).toEqual(['blocker'])
      expect(mockPrisma.userBlock.findMany).not.toHaveBeenCalled()
    })

    it.each([
      ['the recipient blocked the actor', { blockerId: 'recipient', blockedId: 'actor' }],
      ['the actor blocked the recipient', { blockerId: 'actor', blockedId: 'recipient' }],
    ])('drops a social notification when %s', async (_case, block) => {
      mockPrisma.userBlock.findMany.mockResolvedValue([block])

      const users = await serviceInternals.getUsersForEvent(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.USER_MENTIONED,
          triggeredBy: 'actor',
          payload: { userId: 'recipient' },
        }),
      )

      expect(users).toEqual([])
    })

    it('withholds a social notification when blocks cannot be read', async () => {
      mockPrisma.userBlock.findMany.mockRejectedValue(new Error('db down'))

      const users = await serviceInternals.getUsersForEvent(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.USER_MENTIONED,
          triggeredBy: 'actor',
          payload: { userId: 'recipient' },
        }),
      )

      expect(users).toEqual([])
    })

    it('game_follow synthetic events return no direct recipients', async () => {
      for (const eventType of [
        NOTIFICATION_EVENTS.FOLLOWED_GAME_NEW_LISTING,
        NOTIFICATION_EVENTS.FOLLOWED_GAME_NEW_PC_LISTING,
      ]) {
        const event = makeEvent({ eventType, payload: { gameId: 'game-1' } })
        const users = await serviceInternals.getUsersForEvent(event)
        expect(users).toEqual([])
      }
    })
  })

  describe('handleNotificationEvent', () => {
    it('listing.approved triggers notifyGameFollowers for handheld', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(makeListingRecord())
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })
      mockPrisma.user.findMany.mockResolvedValue([])
      mockPrisma.device.findUnique.mockResolvedValue(null)
      mockPrisma.notification.create.mockResolvedValue({ id: 'notif-1' })
      mockPrisma.notification.findUnique.mockResolvedValue({ id: 'notif-1' })

      const spy = vi.spyOn(serviceInternals, 'notifyGameFollowers').mockResolvedValue(undefined)

      await serviceInternals.handleNotificationEvent(makeEvent())

      expect(spy).toHaveBeenCalledWith(makeEvent(), ['author-1'], 'listing')
    })

    it('pcListing.approved triggers notifyGameFollowers for pcListing', async () => {
      mockPrisma.pcListing.findUnique.mockResolvedValue(makePcListingRecord())
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })
      mockPrisma.notification.create.mockResolvedValue({ id: 'notif-2' })
      mockPrisma.notification.findUnique.mockResolvedValue({ id: 'notif-2' })

      const spy = vi.spyOn(serviceInternals, 'notifyGameFollowers').mockResolvedValue(undefined)

      const event = makeEvent({
        eventType: NOTIFICATION_EVENTS.PC_LISTING_APPROVED,
        entityType: 'pcListing',
        entityId: 'pc-listing-1',
        payload: { pcListingId: 'pc-listing-1' },
      })

      await serviceInternals.handleNotificationEvent(event)

      expect(spy).toHaveBeenCalledWith(event, ['pc-author-1'], 'pcListing')
    })

    it('listing.approved triggers notifyMatchingHardwareUsers', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(
        makeListingRecord({ gameTitle: 'Test', socId: 'soc-1' }),
      )
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })
      mockPrisma.user.findMany.mockResolvedValue([])
      mockPrisma.device.findUnique.mockResolvedValue(null)
      mockPrisma.notification.create.mockResolvedValue({ id: 'notif-1' })
      mockPrisma.notification.findUnique.mockResolvedValue({ id: 'notif-1' })

      vi.spyOn(serviceInternals, 'notifyGameFollowers').mockResolvedValue(undefined)
      const spy = vi.spyOn(serviceInternals, 'notifyMatchingHardwareUsers')

      await serviceInternals.handleNotificationEvent(makeEvent())

      expect(spy).toHaveBeenCalledWith(makeEvent(), ['author-1'])
    })

    it('pcListing.approved does NOT trigger notifyMatchingHardwareUsers', async () => {
      mockPrisma.pcListing.findUnique.mockResolvedValue(makePcListingRecord())
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })
      mockPrisma.notification.create.mockResolvedValue({ id: 'notif-2' })
      mockPrisma.notification.findUnique.mockResolvedValue({ id: 'notif-2' })

      vi.spyOn(serviceInternals, 'notifyGameFollowers').mockResolvedValue(undefined)
      const spy = vi.spyOn(serviceInternals, 'notifyMatchingHardwareUsers')

      const event = makeEvent({
        eventType: NOTIFICATION_EVENTS.PC_LISTING_APPROVED,
        entityType: 'pcListing',
        entityId: 'pc-listing-1',
        payload: { pcListingId: 'pc-listing-1' },
      })

      await serviceInternals.handleNotificationEvent(event)

      expect(spy).not.toHaveBeenCalled()
    })

    it('does not crash on unknown event types', async () => {
      await expect(
        serviceInternals.handleNotificationEvent(
          makeEvent({ eventType: 'unknown.event', payload: {} }),
        ),
      ).resolves.not.toThrow()
    })
  })

  describe('notifyGameFollowers', () => {
    it('creates notifications for game followers (handheld)', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(makeListingRecord({ gameTitle: 'Zelda' }))
      mockGameFollowIterator(['follower-1', 'follower-2'])
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })
      mockPrisma.game.findUnique.mockResolvedValue({ id: 'game-1', title: 'Zelda' })
      mockPrisma.notification.create.mockResolvedValue({ id: 'notif-1' })
      mockPrisma.notification.findUnique.mockResolvedValue({ id: 'notif-1' })

      await serviceInternals.notifyGameFollowers(
        makeEvent({ payload: { listingId: 'listing-1' } }),
        ['author-1'],
        'listing',
      )

      const ids = getScheduledUserIds()
      expect(ids).toContain('follower-1')
      expect(ids).toContain('follower-2')
    })

    it('skips followers with a block with the report author, not the approving moderator', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(makeListingRecord({ authorId: 'author-1' }))
      mockGameFollowIterator(['blocked-author', 'blocked-moderator'])
      mockPrisma.userBlock.findMany.mockResolvedValue([
        { blockerId: 'blocked-author', blockedId: 'author-1' },
      ])
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })
      mockPrisma.game.findUnique.mockResolvedValue({ id: 'game-1', title: 'Zelda' })
      mockPrisma.notification.create.mockResolvedValue({ id: 'notif-1' })
      mockPrisma.notification.findUnique.mockResolvedValue({ id: 'notif-1' })

      await serviceInternals.notifyGameFollowers(makeEvent(), [], 'listing')

      expect(mockPrisma.userBlock.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            { blockedId: 'author-1' },
            {
              blockerId: 'author-1',
              blocked: { role: { notIn: [Role.MODERATOR, Role.ADMIN, Role.SUPER_ADMIN] } },
            },
          ],
        },
        select: { blockerId: true, blockedId: true },
      })
      expect(getScheduledUserIds()).toEqual(['blocked-moderator'])
    })

    it('reads blocks once for all follower batches', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(makeListingRecord({ authorId: 'author-1' }))
      mockIterateFollowerUserIds.mockImplementation(async function* () {
        yield ['follower-1', 'blocked-1']
        yield ['follower-2', 'blocked-2']
      })
      mockPrisma.userBlock.findMany.mockResolvedValue([
        { blockerId: 'blocked-1', blockedId: 'author-1' },
        { blockerId: 'author-1', blockedId: 'blocked-2' },
      ])
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })
      mockPrisma.game.findUnique.mockResolvedValue({ id: 'game-1', title: 'Zelda' })
      mockPrisma.notification.create.mockResolvedValue({ id: 'notif-1' })
      mockPrisma.notification.findUnique.mockResolvedValue({ id: 'notif-1' })

      await serviceInternals.notifyGameFollowers(makeEvent(), [], 'listing')

      expect(mockPrisma.userBlock.findMany).toHaveBeenCalledTimes(1)
      expect(getScheduledUserIds()).toEqual(['follower-1', 'follower-2'])
    })

    it('creates notifications for game followers (PC listing)', async () => {
      mockPrisma.pcListing.findUnique.mockResolvedValue(
        makePcListingRecord({ gameId: 'game-2', gameTitle: 'Elden Ring' }),
      )
      mockGameFollowIterator(['pc-follower-1'])
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })
      mockPrisma.game.findUnique.mockResolvedValue({ id: 'game-2', title: 'Elden Ring' })
      mockPrisma.notification.create.mockResolvedValue({ id: 'notif-1' })
      mockPrisma.notification.findUnique.mockResolvedValue({ id: 'notif-1' })

      const event = makeEvent({
        eventType: NOTIFICATION_EVENTS.PC_LISTING_APPROVED,
        entityType: 'pcListing',
        entityId: 'pc-listing-1',
        payload: { pcListingId: 'pc-listing-1' },
      })

      await serviceInternals.notifyGameFollowers(event, [], 'pcListing')

      const call = mockScheduleNotification.mock.calls[0][0] as {
        userId: string
        type: NotificationType
      }
      expect(call.userId).toBe('pc-follower-1')
      expect(call.type).toBe(NotificationType.FOLLOWED_GAME_NEW_PC_LISTING)
    })

    it('excludes already-notified users', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(makeListingRecord({ gameTitle: 'Zelda' }))
      mockGameFollowIterator(['author-1', 'follower-1'])
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })
      mockPrisma.game.findUnique.mockResolvedValue({ id: 'game-1', title: 'Zelda' })
      mockPrisma.notification.create.mockResolvedValue({ id: 'notif-1' })
      mockPrisma.notification.findUnique.mockResolvedValue({ id: 'notif-1' })

      await serviceInternals.notifyGameFollowers(
        makeEvent({ payload: { listingId: 'listing-1' } }),
        ['author-1'],
        'listing',
      )

      const ids = getScheduledUserIds()
      expect(ids).not.toContain('author-1')
      expect(ids).toContain('follower-1')
    })

    it('excludes the triggering user', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(makeListingRecord({ gameTitle: 'Zelda' }))
      mockGameFollowIterator(['admin-1', 'follower-1'])
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })
      mockPrisma.game.findUnique.mockResolvedValue({ id: 'game-1', title: 'Zelda' })
      mockPrisma.notification.create.mockResolvedValue({ id: 'notif-1' })
      mockPrisma.notification.findUnique.mockResolvedValue({ id: 'notif-1' })

      await serviceInternals.notifyGameFollowers(
        makeEvent({ triggeredBy: 'admin-1', payload: { listingId: 'listing-1' } }),
        [],
        'listing',
      )

      const ids = getScheduledUserIds()
      expect(ids).not.toContain('admin-1')
      expect(ids).toContain('follower-1')
    })

    it('filters out banned followers', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(makeListingRecord({ gameTitle: 'Zelda' }))
      mockGameFollowIterator(['banned-user', 'clean-user'])
      mockPrisma.userBan.findMany.mockResolvedValue([{ userId: 'banned-user' }])
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })
      mockPrisma.game.findUnique.mockResolvedValue({ id: 'game-1', title: 'Zelda' })
      mockPrisma.notification.create.mockResolvedValue({ id: 'notif-1' })
      mockPrisma.notification.findUnique.mockResolvedValue({ id: 'notif-1' })

      await serviceInternals.notifyGameFollowers(
        makeEvent({ payload: { listingId: 'listing-1' } }),
        [],
        'listing',
      )

      const ids = getScheduledUserIds()
      expect(ids).not.toContain('banned-user')
      expect(ids).toContain('clean-user')
    })

    it('skips when no game found for listing', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(null)

      await serviceInternals.notifyGameFollowers(
        makeEvent({ payload: { listingId: 'non-existent' } }),
        [],
        'listing',
      )

      expect(mockPrisma.notification.create).not.toHaveBeenCalled()
    })
  })

  describe('mapEventToNotificationType', () => {
    const mappings: [string, NotificationType][] = [
      ['listing.approved', NotificationType.LISTING_APPROVED],
      ['pcListing.approved', NotificationType.LISTING_APPROVED],
      ['listing.rejected', NotificationType.LISTING_REJECTED],
      ['pcListing.rejected', NotificationType.LISTING_REJECTED],
      ['game_follow.new_listing', NotificationType.FOLLOWED_GAME_NEW_LISTING],
      ['game_follow.new_pc_listing', NotificationType.FOLLOWED_GAME_NEW_PC_LISTING],
      [NOTIFICATION_EVENTS.REPORT_CREATED, NotificationType.REPORT_CREATED],
      [NOTIFICATION_EVENTS.REPORT_STATUS_CHANGED, NotificationType.REPORT_STATUS_CHANGED],
      ['listing.commented', NotificationType.COMMENT_ON_LISTING],
    ]

    it.each(mappings)('%s maps to correct NotificationType', (eventType, expectedType) => {
      const result = serviceInternals.mapEventToNotificationType(eventType)
      expect(result).toBe(expectedType)
    })

    it('returns null for unknown event types', () => {
      expect(serviceInternals.mapEventToNotificationType('unknown.event')).toBeNull()
    })
  })

  describe('enrichContextWithData', () => {
    it('enriches PC listing data when pcListingId is present', async () => {
      mockPrisma.pcListing.findUnique.mockResolvedValue(
        makePcListingRecord({ gameTitle: 'PC Game Title' }),
      )
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })

      const context = await serviceInternals.enrichContextWithData(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.PC_LISTING_APPROVED,
          payload: { pcListingId: 'pc-listing-1' },
        }),
        NotificationType.LISTING_APPROVED,
      )

      expect(context.pcListingId).toBe('pc-listing-1')
      expect(context.listingTitle).toBe('PC Game Title')
      expect(context.gameTitle).toBe('PC Game Title')
      expect(context.gameId).toBe('game-1')
      expect(context.pcHardwareName).toBe('AMD Ryzen 7 7800X3D / NVIDIA RTX 4070')
      expect(context.emulatorName).toBe('RPCS3')
    })

    it('enriches handheld listing data when listingId is present', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(
        makeListingRecord({
          gameTitle: 'Zelda',
          deviceId: 'dev-1',
          emulatorName: 'AetherSX2',
        }),
      )
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin' })

      const context = await serviceInternals.enrichContextWithData(
        makeEvent({ payload: { listingId: 'listing-1' } }),
        NotificationType.LISTING_APPROVED,
      )

      expect(context.listingId).toBe('listing-1')
      expect(context.listingTitle).toBe('Zelda')
      expect(context.deviceName).toBe('Retroid RP4')
      expect(context.emulatorName).toBe('AetherSX2')
    })
  })

  describe('createNotification', () => {
    it('sends email for immediate BOTH delivery', async () => {
      const { NotificationService } = await import('./service')
      service = new NotificationService({ enableEmailDelivery: true })
      mockPrisma.notification.create.mockResolvedValue({ id: 'notification-1' })
      mockPrisma.notification.update.mockResolvedValue({ id: 'notification-1' })
      mockPrisma.user.findUnique.mockResolvedValue({ email: 'user@example.com' })

      const result = await service.createNotification(
        {
          userId: 'user-1',
          type: NotificationType.FEATURE_ANNOUNCEMENT,
          category: NotificationCategory.SYSTEM,
          title: 'Release available',
          message: 'A new release is ready.',
          deliveryChannel: DeliveryChannel.BOTH,
        },
        { immediate: true },
      )

      expect(result).toBe('notification-1')
      expect(mockSendNotificationEmail).toHaveBeenCalledWith(
        'user@example.com',
        expect.objectContaining({
          userId: 'user-1',
          deliveryChannel: DeliveryChannel.BOTH,
        }),
      )
      expect(mockPrisma.notification.update).toHaveBeenCalledWith({
        where: { id: 'notification-1' },
        data: { deliveryStatus: NotificationDeliveryStatus.SENT },
      })
    })
  })

  describe('createNotificationFromEvent', () => {
    it('creates a scheduled listing approval notification from enriched listing data', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(
        makeListingRecord({
          gameTitle: 'The Legend of Zelda',
          deviceModelName: 'Pocket S',
          deviceBrandName: 'AYN',
          emulatorName: 'Sudachi',
        }),
      )
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Moderator' })

      const result = await service.createNotificationFromEvent(
        makeEvent({
          payload: {
            listingId: 'listing-1',
            approvedBy: 'admin-1',
            approvedAt: '2026-05-13T14:00:00.000Z',
          },
        }),
        'author-1',
      )

      expect(result).toBe('batch-id-1')
      expect(mockPrisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'author-1',
            type: NotificationType.LISTING_APPROVED,
          }),
        }),
      )
      expect(mockScheduleNotification).toHaveBeenCalledTimes(1)

      const notification = mockScheduleNotification.mock.calls[0][0]
      expect(notification).toMatchObject({
        userId: 'author-1',
        type: NotificationType.LISTING_APPROVED,
        category: NotificationCategory.MODERATION,
        title: 'Your Handheld Report has been approved',
        message: 'Your Handheld Report "The Legend of Zelda" has been approved by Moderator',
        actionUrl: '/listings/listing-1',
        deliveryChannel: DeliveryChannel.IN_APP,
        metadata: {
          listingId: 'listing-1',
          approvedBy: 'Moderator',
          approvedAt: '2026-05-13T14:00:00.000Z',
        },
      })
    })

    it('creates a scheduled PC listing approval notification with the PC listing URL', async () => {
      mockPrisma.pcListing.findUnique.mockResolvedValue(
        makePcListingRecord({ gameId: 'game-2', gameTitle: 'Elden Ring' }),
      )
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Moderator' })

      const result = await service.createNotificationFromEvent(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.PC_LISTING_APPROVED,
          entityType: 'pcListing',
          entityId: 'pc-listing-1',
          payload: {
            pcListingId: 'pc-listing-1',
            approvedBy: 'admin-1',
            approvedAt: '2026-05-13T14:00:00.000Z',
          },
        }),
        'pc-author-1',
      )

      expect(result).toBe('batch-id-1')
      expect(mockScheduleNotification).toHaveBeenCalledTimes(1)

      const notification = mockScheduleNotification.mock.calls[0][0]
      expect(notification).toMatchObject({
        userId: 'pc-author-1',
        type: NotificationType.LISTING_APPROVED,
        category: NotificationCategory.MODERATION,
        title: 'Your PC Report has been approved',
        message: 'Your PC Report "Elden Ring" has been approved by Moderator',
        actionUrl: '/pc-listings/pc-listing-1',
        deliveryChannel: DeliveryChannel.IN_APP,
        metadata: {
          pcListingId: 'pc-listing-1',
          approvedBy: 'Moderator',
          approvedAt: '2026-05-13T14:00:00.000Z',
        },
      })
    })
  })

  describe('notification template integration', () => {
    it('LISTING_APPROVED uses /pc-listings/ URL for PC listings', async () => {
      const { notificationTemplateEngine } = await import('./templates')
      const template = notificationTemplateEngine.generateTemplate(
        NotificationType.LISTING_APPROVED,
        { pcListingId: 'pc-123', listingTitle: 'Elden Ring' },
      )
      expect(template.actionUrl).toBe('/pc-listings/pc-123')
      expect(template.message).toContain('Elden Ring')
    })

    it('LISTING_APPROVED uses /listings/ URL for handheld listings', async () => {
      const { notificationTemplateEngine } = await import('./templates')
      const template = notificationTemplateEngine.generateTemplate(
        NotificationType.LISTING_APPROVED,
        { listingId: 'listing-456', listingTitle: 'Zelda' },
      )
      expect(template.actionUrl).toBe('/listings/listing-456')
    })

    it('FOLLOWED_GAME_NEW_PC_LISTING links to /pc-listings/', async () => {
      const { notificationTemplateEngine } = await import('./templates')
      const template = notificationTemplateEngine.generateTemplate(
        NotificationType.FOLLOWED_GAME_NEW_PC_LISTING,
        { pcListingId: 'pc-789', gameTitle: 'Cyberpunk' },
      )
      expect(template.actionUrl).toBe('/pc-listings/pc-789')
      expect(template.message).toContain('Cyberpunk')
    })

    it('LISTING_REJECTED uses /pc-listings/ URL for PC listings', async () => {
      const { notificationTemplateEngine } = await import('./templates')
      const template = notificationTemplateEngine.generateTemplate(
        NotificationType.LISTING_REJECTED,
        {
          pcListingId: 'pc-456',
          listingTitle: 'Cyberpunk',
          rejectedBy: 'Admin',
          rejectionReason: 'Incomplete',
        },
      )
      expect(template.actionUrl).toBe('/pc-listings/pc-456')
      expect(template.message).toContain('Cyberpunk')
      expect(template.message).toContain('Incomplete')
    })

    it('LISTING_REJECTED uses /listings/ URL for handheld listings', async () => {
      const { notificationTemplateEngine } = await import('./templates')
      const template = notificationTemplateEngine.generateTemplate(
        NotificationType.LISTING_REJECTED,
        { listingId: 'listing-789', listingTitle: 'Zelda' },
      )
      expect(template.actionUrl).toBe('/listings/listing-789')
    })

    it('FOLLOWED_GAME_NEW_LISTING links to /listings/', async () => {
      const { notificationTemplateEngine } = await import('./templates')
      const template = notificationTemplateEngine.generateTemplate(
        NotificationType.FOLLOWED_GAME_NEW_LISTING,
        { listingId: 'listing-101', gameTitle: 'Mario' },
      )
      expect(template.actionUrl).toBe('/listings/listing-101')
      expect(template.message).toContain('Mario')
    })
  })

  describe('PC comment recipients', () => {
    it('routes a PC reply to the parent PC comment author', async () => {
      mockPrisma.pcListingComment.findUnique.mockImplementation(
        ({ where }: { where: { id: string } }) =>
          Promise.resolve({ userId: where.id === 'pc-parent-1' ? 'parent-author-1' : 'replier-1' }),
      )

      const users = await serviceInternals.getUsersForEvent(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.COMMENT_REPLIED,
          entityType: 'pcListing',
          entityId: 'pc-listing-1',
          triggeredBy: 'replier-1',
          payload: {
            pcListingId: 'pc-listing-1',
            commentId: 'pc-reply-1',
            parentId: 'pc-parent-1',
          },
        }),
      )

      expect(users).toEqual(['parent-author-1'])
      expect(mockPrisma.pcListingComment.findUnique).toHaveBeenCalledWith({
        where: { id: 'pc-parent-1' },
        select: { userId: true },
      })
      expect(mockPrisma.comment.findUnique).not.toHaveBeenCalled()
    })

    it('still routes a handheld reply to the parent comment author', async () => {
      mockPrisma.comment.findUnique.mockImplementation(({ where }: { where: { id: string } }) =>
        Promise.resolve({ userId: where.id === 'parent-1' ? 'parent-author-1' : 'replier-1' }),
      )

      const users = await serviceInternals.getUsersForEvent(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.COMMENT_REPLIED,
          triggeredBy: 'replier-1',
          payload: { listingId: 'listing-1', commentId: 'reply-1', parentId: 'parent-1' },
        }),
      )

      expect(users).toEqual(['parent-author-1'])
      expect(mockPrisma.pcListingComment.findUnique).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'handheld', payload: { listingId: 'listing-1' }, model: 'comment' as const },
      { name: 'PC', payload: { pcListingId: 'pc-listing-1' }, model: 'pcListingComment' as const },
    ])('routes a $name comment vote to the comment author', async ({ payload, model }) => {
      mockPrisma[model].findUnique.mockResolvedValue({ userId: 'comment-author-1' })

      const users = await serviceInternals.getUsersForEvent(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.COMMENT_VOTED,
          entityType: 'comment',
          entityId: 'comment-1',
          triggeredBy: 'voter-1',
          payload: { ...payload, commentId: 'comment-1', voteValue: true },
        }),
      )

      expect(users).toEqual(['comment-author-1'])
    })

    it('builds a PC reply notification from the PC comment', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Sam' })
      mockPrisma.pcListing.findUnique.mockResolvedValue(makePcListingRecord())
      mockPrisma.pcListingComment.findUnique.mockResolvedValue({
        id: 'pc-reply-1',
        content: 'Try Vulkan',
        parentId: 'pc-parent-1',
      })

      await service.createNotificationFromEvent(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.COMMENT_REPLIED,
          entityType: 'pcListing',
          entityId: 'pc-listing-1',
          triggeredBy: 'replier-1',
          payload: {
            pcListingId: 'pc-listing-1',
            commentId: 'pc-reply-1',
            parentId: 'pc-parent-1',
          },
        }),
        'parent-author-1',
      )

      expect(mockScheduleNotification.mock.calls[0][0]).toMatchObject({
        type: NotificationType.COMMENT_REPLY,
        message: 'Sam replied to your comment: "Try Vulkan"',
        actionUrl: '/pc-listings/pc-listing-1#comment-pc-reply-1',
      })
      expect(mockPrisma.comment.findUnique).not.toHaveBeenCalled()
    })
  })

  describe('report alerts', () => {
    it('names the handheld setup and reason and links to the handheld admin reports', async () => {
      mockPrisma.listing.findUnique.mockResolvedValue(
        makeListingRecord({
          gameTitle: 'Zelda',
          deviceModelName: 'Pocket 5',
          emulatorName: 'Eden',
        }),
      )
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Reporter' })

      await service.createNotificationFromEvent(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.REPORT_CREATED,
          entityType: 'listingReport',
          entityId: 'report-1',
          triggeredBy: 'reporter-1',
          payload: {
            reportId: 'report-1',
            reportReason: ReportReason.SPAM,
            listingId: 'listing-1',
          },
        }),
        'moderator-1',
      )

      expect(mockScheduleNotification.mock.calls[0][0]).toMatchObject({
        userId: 'moderator-1',
        type: NotificationType.REPORT_CREATED,
        title: 'Handheld Report reported',
        message:
          'A user reported the Handheld Report for "Zelda" on Retroid Pocket 5 with Eden. Reason: Spam.',
        actionUrl: '/admin/reports?type=handheld&search=Zelda',
      })
    })

    it('names the PC hardware and links to the PC admin reports', async () => {
      mockPrisma.pcListing.findUnique.mockResolvedValue(
        makePcListingRecord({ gameTitle: 'Elden Ring', hasGpu: false }),
      )
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Reporter' })

      await service.createNotificationFromEvent(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.REPORT_CREATED,
          entityType: 'pcListingReport',
          entityId: 'report-2',
          triggeredBy: 'reporter-1',
          payload: {
            reportId: 'report-2',
            reportReason: ReportReason.MISLEADING_INFORMATION,
            pcListingId: 'pc-listing-1',
          },
        }),
        'moderator-1',
      )

      expect(mockScheduleNotification.mock.calls[0][0]).toMatchObject({
        title: 'PC Report reported',
        message:
          'A user reported the PC Report for "Elden Ring" on AMD Ryzen 7 7800X3D / integrated graphics with RPCS3. Reason: Misleading Information.',
        actionUrl: '/admin/reports?type=pc&search=Elden+Ring',
      })
    })
  })

  describe('deduplication', () => {
    function voteEvent(listingId: string): NotificationEventData {
      return makeEvent({
        eventType: NOTIFICATION_EVENTS.LISTING_VOTED,
        triggeredBy: 'voter-1',
        payload: { listingId, voteValue: true },
      })
    }

    beforeEach(() => {
      mockPrisma.listing.findUnique.mockImplementation(({ where }: { where: { id: string } }) =>
        Promise.resolve(makeListingRecord({ id: where.id })),
      )
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Voter' })
    })

    it('stores the canonical type and checks its window', async () => {
      await service.createNotificationFromEvent(voteEvent('listing-1'), 'author-1')

      expect(mockPrisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'author-1',
            type: NotificationType.LISTING_VOTE_UP,
          }),
        }),
      )
      expect(mockScheduleNotification.mock.calls[0][0].type).toBe(NotificationType.LISTING_VOTE_UP)
    })

    it('keeps a notification about a different report inside the window', async () => {
      mockPrisma.notification.findFirst.mockResolvedValue({ id: 'existing-1' })
      mockPrisma.notification.findMany.mockResolvedValue([
        { metadata: JSON.stringify({ listingId: 'listing-1', voteValue: true }) },
      ])

      const result = await service.createNotificationFromEvent(voteEvent('listing-2'), 'author-1')

      expect(result).toBe('batch-id-1')
      expect(mockScheduleNotification).toHaveBeenCalledTimes(1)
    })

    it('drops a notification about the same report inside the window', async () => {
      mockPrisma.notification.findMany.mockResolvedValue([
        { metadata: JSON.stringify({ listingId: 'listing-1', voteValue: true }) },
      ])

      const result = await service.createNotificationFromEvent(voteEvent('listing-1'), 'author-1')

      expect(result).toBeNull()
      expect(mockScheduleNotification).not.toHaveBeenCalled()
    })

    it('keeps a second report alert about a different report', async () => {
      mockPrisma.notification.findFirst.mockResolvedValue({ id: 'existing-1' })
      mockPrisma.notification.findMany.mockResolvedValue([
        { metadata: JSON.stringify({ reportId: 'report-1', listingId: 'listing-1' }) },
      ])

      const result = await service.createNotificationFromEvent(
        makeEvent({
          eventType: NOTIFICATION_EVENTS.REPORT_CREATED,
          entityType: 'listingReport',
          entityId: 'report-2',
          triggeredBy: 'reporter-2',
          payload: { reportId: 'report-2', listingId: 'listing-1' },
        }),
        'moderator-1',
      )

      expect(result).toBe('batch-id-1')
    })
  })
})
