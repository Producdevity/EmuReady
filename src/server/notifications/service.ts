import { logger } from '@/lib/logger'
import { prisma } from '@/server/db'
import { notificationAnalyticsService } from '@/server/notifications/analyticsService'
import { notificationBatchingService } from '@/server/notifications/batchingService'
import { GameFollowRepository } from '@/server/repositories/game-follow.repository'
import { NotificationPreferencesRepository } from '@/server/repositories/notification-preferences.repository'
import { NotificationRecipientsRepository } from '@/server/repositories/notification-recipients.repository'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { paginate, calculateOffset } from '@/server/utils/pagination'
import { hasRolePermission } from '@/utils/permissions'
import { ms } from '@/utils/time'
import {
  DeliveryChannel,
  type NotificationCategory,
  NotificationDeliveryStatus,
  NotificationType,
  type Prisma,
  Role,
} from '@orm/client'
import { createEmailService } from './emailService'
import {
  NOTIFICATION_EVENTS,
  type NotificationEventData,
  notificationEventEmitter,
} from './eventEmitter'
import { notificationRateLimitService } from './rateLimitService'
import { notificationTemplateEngine, type TemplateContext } from './templates'
import type {
  NotificationData,
  NotificationDeliveryResult,
  NotificationEventPayload,
  NotificationServiceConfig,
} from './types'
import type { ListingType } from '@/schemas/common'

// Moderation and system notifications are never suppressed by blocks.
const BLOCK_FILTERED_EVENTS: ReadonlySet<string> = new Set([
  NOTIFICATION_EVENTS.LISTING_COMMENTED,
  NOTIFICATION_EVENTS.LISTING_VOTED,
  NOTIFICATION_EVENTS.COMMENT_CREATED,
  NOTIFICATION_EVENTS.COMMENT_REPLIED,
  NOTIFICATION_EVENTS.COMMENT_VOTED,
  NOTIFICATION_EVENTS.USER_MENTIONED,
  'comment.upvoted',
  'comment.downvoted',
])

const COMMENT_NOTIFICATION_TYPES: ReadonlySet<NotificationType> = new Set([
  NotificationType.LISTING_COMMENT,
  NotificationType.COMMENT_REPLY,
  NotificationType.USER_MENTION,
  NotificationType.COMMENT_UPVOTED,
  NotificationType.COMMENT_DOWNVOTED,
])

// The first of these present in a notification's metadata identifies what it is about.
const DEDUPLICATION_TARGET_KEYS = [
  'reportId',
  'commentId',
  'pcListingId',
  'listingId',
  'gameId',
  'emulatorId',
] as const

function getDeduplicationTarget(metadata: Record<string, unknown> | undefined) {
  if (!metadata) return null
  for (const key of DEDUPLICATION_TARGET_KEYS) {
    const value = metadata[key]
    if (typeof value === 'string' && value.length > 0) return { key, value }
  }
  return null
}

function readStoredMetadata(metadata: Prisma.JsonValue): Record<string, unknown> | null {
  const parsed: unknown = typeof metadata === 'string' ? JSON.parse(metadata) : metadata
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null
  return Object.fromEntries(Object.entries(parsed))
}

function getReportTypeForEvent(eventData: NotificationEventData): ListingType {
  return eventData.entityType === 'pcListing' || eventData.payload?.pcListingId ? 'pc' : 'handheld'
}

export class NotificationService {
  private config: NotificationServiceConfig
  private emailService = createEmailService()
  private prefRepo = new NotificationPreferencesRepository(prisma)
  private readonly recipientRepository = new NotificationRecipientsRepository(prisma)
  private readonly userBlocks = new UserBlockRepository(prisma)
  private listenersSetup = false
  private systemRoles: Role[] = [Role.MODERATOR, Role.ADMIN, Role.SUPER_ADMIN]
  private aliasPreferenceMap: Partial<Record<NotificationType, NotificationType>> = {
    [NotificationType.COMMENT_ON_LISTING]: NotificationType.LISTING_COMMENT,
    [NotificationType.REPLY_TO_COMMENT]: NotificationType.COMMENT_REPLY,
    [NotificationType.LISTING_UPVOTED]: NotificationType.LISTING_VOTE_UP,
    [NotificationType.LISTING_DOWNVOTED]: NotificationType.LISTING_VOTE_DOWN,
  }

  constructor(config: Partial<NotificationServiceConfig> = {}) {
    this.config = {
      enableEmailDelivery: false,
      ...config,
    }
    this.setupEventListeners()
  }

  async createNotification(
    data: NotificationData,
    options: {
      immediate?: boolean
      scheduledFor?: Date
    } = {},
  ): Promise<string> {
    const rateLimitStatus = await notificationRateLimitService.checkRateLimit(
      data.userId,
      data.type,
    )

    if (!rateLimitStatus.allowed) {
      console.warn(`Notification blocked by rate limit: ${rateLimitStatus.reason}`)
      throw new Error(`Rate limit exceeded: ${rateLimitStatus.reason}`)
    }

    notificationRateLimitService.recordNotification(data.userId, data.type)

    const useImmediate = options.immediate ?? false
    const scheduledFor = options.scheduledFor ?? new Date()

    if (useImmediate) {
      const notification = await prisma.notification.create({
        data: {
          userId: data.userId,
          type: data.type,
          category: data.category,
          title: data.title,
          message: data.message,
          actionUrl: data.actionUrl,
          metadata: data.metadata ? JSON.stringify(data.metadata) : undefined,
          deliveryChannel: data.deliveryChannel || DeliveryChannel.IN_APP,
          deliveryStatus: NotificationDeliveryStatus.PENDING,
        },
      })

      await this.deliverNotification(notification.id, data)

      notificationAnalyticsService.clearCache()

      return notification.id
    }

    return notificationBatchingService.scheduleNotification(data, scheduledFor)
  }

  async createNotificationFromEvent(
    eventData: NotificationEventData,
    userId: string,
  ): Promise<string | null> {
    try {
      let notificationType = this.mapEventToNotificationType(eventData.eventType)
      if (eventData.eventType === 'listing.voted') {
        const vote = eventData.payload?.voteValue ?? true
        notificationType = vote
          ? NotificationType.LISTING_UPVOTED
          : NotificationType.LISTING_DOWNVOTED
      }
      if (eventData.eventType === 'comment.voted') {
        const vote = eventData.payload?.voteValue ?? true
        notificationType = vote
          ? NotificationType.COMMENT_UPVOTED
          : NotificationType.COMMENT_DOWNVOTED
      }
      if (!notificationType) return null

      const shouldSend = await this.shouldSendNotification(userId, notificationType, eventData)
      if (!shouldSend) return null

      const storedType = this.aliasPreferenceMap[notificationType] ?? notificationType

      const enrichedContext = await this.enrichContextWithData(eventData, storedType)

      const template = notificationTemplateEngine.generateTemplate(storedType, enrichedContext)

      const isDuplicate = await this.checkForDuplicateNotification(
        userId,
        storedType,
        template.metadata,
      )
      if (isDuplicate) {
        logger.log(`Skipping duplicate notification for user ${userId}, type ${storedType}`)
        return null
      }

      const notificationData: NotificationData = {
        userId,
        type: storedType,
        category: notificationTemplateEngine.getCategory(storedType),
        title: template.title,
        message: template.message,
        actionUrl: template.actionUrl,
        metadata: template.metadata,
        deliveryChannel: DeliveryChannel.IN_APP,
      }

      return await this.createNotification(notificationData, {
        immediate: false,
      })
    } catch (error) {
      logger.error('Error creating notification from event:', error)
      return null
    }
  }

  private async deliverNotification(notificationId: string, data: NotificationData): Promise<void> {
    const deliveryResults: NotificationDeliveryResult[] = []

    const inAppResult = this.deliverInApp()
    deliveryResults.push(inAppResult)

    if (
      this.config.enableEmailDelivery &&
      this.emailService &&
      (data.deliveryChannel === DeliveryChannel.EMAIL ||
        data.deliveryChannel === DeliveryChannel.BOTH)
    ) {
      const user = await prisma.user.findUnique({
        where: { id: data.userId },
        select: { email: true },
      })

      if (user?.email) {
        const emailResult = await this.emailService.sendNotificationEmail(user.email, data)
        deliveryResults.push(emailResult)
      }
    }

    const hasSuccessfulDelivery = deliveryResults.some((result) => result.success)
    const allDeliveriesFailed = deliveryResults.every((result) => !result.success)

    await prisma.notification.update({
      where: { id: notificationId },
      data: {
        deliveryStatus: hasSuccessfulDelivery
          ? NotificationDeliveryStatus.SENT
          : allDeliveriesFailed
            ? NotificationDeliveryStatus.FAILED
            : NotificationDeliveryStatus.PENDING,
      },
    })
  }

  private deliverInApp(): NotificationDeliveryResult {
    return {
      success: true,
      channel: DeliveryChannel.IN_APP,
      status: NotificationDeliveryStatus.SENT,
    }
  }

  private async shouldSendNotification(
    userId: string,
    notificationType: NotificationType,
    eventData: NotificationEventData,
  ): Promise<boolean> {
    const preference = await this.prefRepo.getByType(userId, notificationType)

    const aliasType = this.aliasPreferenceMap[notificationType]
    const aliasPreference =
      !preference && aliasType ? await this.prefRepo.getByType(userId, aliasType) : null

    if (!preference && !aliasPreference) {
      if (
        notificationType === NotificationType.MAINTENANCE_NOTICE ||
        notificationType === NotificationType.FEATURE_ANNOUNCEMENT ||
        notificationType === NotificationType.POLICY_UPDATE
      ) {
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { role: true },
        })
        return user ? hasRolePermission(user.role, Role.MODERATOR) : false
      }
      return true
    }
    if (!(preference?.inAppEnabled ?? aliasPreference?.inAppEnabled ?? true)) return false

    if (eventData.payload?.listingId) {
      const listingPreference = await this.prefRepo.getListingPreference(
        userId,
        eventData.payload.listingId,
      )
      if (listingPreference && !listingPreference.isEnabled) return false
    }

    return true
  }

  private mapEventToNotificationType(eventType: string): NotificationType | null {
    const eventTypeMap: Record<string, NotificationType> = {
      'listing.created': NotificationType.NEW_DEVICE_LISTING,
      'listing.commented': NotificationType.COMMENT_ON_LISTING,
      'listing.voted': NotificationType.LISTING_UPVOTED,
      'comment.created': NotificationType.COMMENT_ON_LISTING,
      'comment.replied': NotificationType.REPLY_TO_COMMENT,
      'comment.upvoted': NotificationType.COMMENT_UPVOTED,
      'comment.downvoted': NotificationType.COMMENT_DOWNVOTED,
      'user.mentioned': NotificationType.USER_MENTION,
      'listing.approved': NotificationType.LISTING_APPROVED,
      'pcListing.approved': NotificationType.LISTING_APPROVED,
      'listing.rejected': NotificationType.LISTING_REJECTED,
      'pcListing.rejected': NotificationType.LISTING_REJECTED,
      'content.flagged': NotificationType.CONTENT_FLAGGED,
      'game.added': NotificationType.GAME_ADDED,
      'emulator.updated': NotificationType.EMULATOR_UPDATED,
      'maintenance.scheduled': NotificationType.MAINTENANCE_NOTICE,
      'feature.announced': NotificationType.FEATURE_ANNOUNCEMENT,
      'user.role_changed': NotificationType.ROLE_CHANGED,
      'user.banned': NotificationType.USER_BANNED,
      'user.unbanned': NotificationType.USER_UNBANNED,
      'report.created': NotificationType.REPORT_CREATED,
      'report.status_changed': NotificationType.REPORT_STATUS_CHANGED,
      'developer.verified': NotificationType.VERIFIED_DEVELOPER,
      'game_follow.new_listing': NotificationType.FOLLOWED_GAME_NEW_LISTING,
      'game_follow.new_pc_listing': NotificationType.FOLLOWED_GAME_NEW_PC_LISTING,
    }

    return eventTypeMap[eventType] || null
  }

  async getUserNotifications(
    userId: string,
    options: {
      limit?: number
      offset?: number
      page?: number
      isRead?: boolean
      category?: string
    } = {},
  ) {
    const { limit = 20, offset = 0, page, isRead, category } = options

    const where: Prisma.NotificationWhereInput = { userId }
    if (isRead !== undefined) where.isRead = isRead
    if (category) where.category = category as NotificationCategory

    const actualOffset = calculateOffset({ page, offset }, limit)

    const [notifications, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: actualOffset,
      }),
      prisma.notification.count({ where }),
    ])

    const pagination = paginate({
      total,
      page: page ?? Math.floor(actualOffset / limit) + 1,
      limit,
    })

    return {
      notifications,
      pagination,
    }
  }

  async markAsRead(notificationId: string, userId: string): Promise<void> {
    const updatedCount = await prisma.notification.updateMany({
      where: { id: notificationId, userId, isRead: false },
      data: { isRead: true },
    })

    if (updatedCount.count > 0) {
      notificationAnalyticsService.clearCache()

      logger.log(`Marked notification ${notificationId} as read for user ${userId}`)
    }
  }

  async markAllAsRead(userId: string): Promise<void> {
    const updatedCount = await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    })

    if (updatedCount.count > 0) {
      notificationAnalyticsService.clearCache()

      logger.log(`Marked ${updatedCount.count} notifications as read for user ${userId}`)
    }
  }

  async deleteNotification(notificationId: string, userId: string): Promise<void> {
    const deletedCount = await prisma.notification.deleteMany({
      where: { id: notificationId, userId },
    })

    if (deletedCount.count > 0) {
      notificationAnalyticsService.clearCache()

      console.log(`Deleted notification ${notificationId} for user ${userId}`)
    }
  }

  async getUnreadCount(userId: string): Promise<number> {
    return prisma.notification.count({
      where: { userId, isRead: false },
    })
  }

  async updateNotificationPreference(
    userId: string,
    type: NotificationType,
    preferences: { inAppEnabled?: boolean; emailEnabled?: boolean },
  ): Promise<void> {
    const canonicalType = this.aliasPreferenceMap[type] ?? type
    await this.prefRepo.upsertPreference(userId, canonicalType, preferences)
  }

  async updateListingNotificationPreference(
    userId: string,
    listingId: string,
    isEnabled: boolean,
  ): Promise<void> {
    await this.prefRepo.upsertListingPreference(userId, listingId, isEnabled)
  }

  setupEventListeners(): void {
    if (this.listenersSetup) return

    notificationEventEmitter.onNotificationEvent(this.handleNotificationEvent.bind(this))

    this.listenersSetup = true
  }

  private async handleNotificationEvent(eventData: NotificationEventData): Promise<void> {
    try {
      const userIds = await this.getUsersForEvent(eventData)

      const notificationPromises = userIds.map((userId) =>
        this.createNotificationFromEvent(eventData, userId),
      )

      await Promise.allSettled(notificationPromises)

      if (eventData.eventType === 'listing.approved' && eventData.payload?.listingId) {
        await this.notifyMatchingHardwareUsers(eventData, userIds)
        await this.notifyGameFollowers(eventData, userIds, 'listing')
      }

      if (eventData.eventType === 'pcListing.approved' && eventData.payload?.pcListingId) {
        await this.notifyGameFollowers(eventData, userIds, 'pcListing')
      }
    } catch (error) {
      console.error('Error handling notification event:', error)
    }
  }

  /**
   * Finds users whose device/SoC preferences match the approved listing
   * and sends them NEW_DEVICE_LISTING / NEW_SOC_LISTING notifications.
   */
  private async notifyMatchingHardwareUsers(
    eventData: NotificationEventData,
    alreadyNotifiedIds: string[],
  ): Promise<void> {
    const listingId = eventData.payload?.listingId
    if (!listingId) return

    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      select: { authorId: true, deviceId: true, device: { select: { socId: true } } },
    })
    if (!listing) return

    const payload: NotificationEventPayload = {
      ...eventData.payload,
      deviceId: listing.deviceId,
      socId: listing.device.socId ?? undefined,
    }

    const matchingUsers = await this.getUsersWithMatchingPreferences(payload)
    const excludeSet = new Set(alreadyNotifiedIds)
    if (eventData.triggeredBy) excludeSet.add(eventData.triggeredBy)

    const hardwareUserIds = matchingUsers.map((u) => u.id).filter((id) => !excludeSet.has(id))

    if (hardwareUserIds.length === 0) return

    const filteredIds = await this.filterBannedUsers(hardwareUserIds)
    const finalIds = await this.filterBlockedUsers(filteredIds, listing.authorId)

    // Build a synthetic event so createNotificationFromEvent resolves to
    // NEW_DEVICE_LISTING (the mapping for 'listing.created')
    const hardwareEvent: NotificationEventData = {
      ...eventData,
      eventType: 'listing.created',
      payload: {
        ...eventData.payload,
        deviceId: listing.deviceId,
        socId: listing.device.socId ?? undefined,
      },
    }

    const promises = finalIds.map((userId) =>
      this.createNotificationFromEvent(hardwareEvent, userId),
    )
    await Promise.allSettled(promises)
  }

  /**
   * Notifies followers of a game when a new listing or PC listing is approved.
   * Emits a synthetic game_follow event so it goes through the normal pipeline.
   */
  private async notifyGameFollowers(
    eventData: NotificationEventData,
    alreadyNotifiedIds: string[],
    type: 'listing' | 'pcListing',
  ): Promise<void> {
    const listingId = eventData.payload?.listingId
    const pcListingId = eventData.payload?.pcListingId

    let gameId: string | undefined
    let gameTitle: string | undefined
    let authorId: string | null | undefined

    if (type === 'listing' && listingId) {
      const listing = await prisma.listing.findUnique({
        where: { id: listingId },
        select: { authorId: true, game: { select: { id: true, title: true } } },
      })
      gameId = listing?.game.id
      gameTitle = listing?.game.title
      authorId = listing?.authorId
    } else if (type === 'pcListing' && pcListingId) {
      const pcListing = await prisma.pcListing.findUnique({
        where: { id: pcListingId },
        select: { authorId: true, game: { select: { id: true, title: true } } },
      })
      gameId = pcListing?.game.id
      gameTitle = pcListing?.game.title
      authorId = pcListing?.authorId
    }

    if (!gameId) return

    const repo = new GameFollowRepository(prisma)

    const eventType = type === 'listing' ? 'game_follow.new_listing' : 'game_follow.new_pc_listing'

    const gameFollowEvent: NotificationEventData = {
      ...eventData,
      eventType,
      payload: {
        ...eventData.payload,
        gameId,
        gameTitle,
      },
    }

    const excludeSet = new Set(alreadyNotifiedIds)
    if (eventData.triggeredBy) excludeSet.add(eventData.triggeredBy)

    const withoutBlocked = await this.blockFilterFor(authorId)

    for await (const userIdBatch of repo.iterateFollowerUserIds(gameId)) {
      const candidateIds = userIdBatch.filter((id) => !excludeSet.has(id))
      if (candidateIds.length === 0) continue

      const filteredIds = await this.filterBannedUsers(candidateIds)
      const finalIds = withoutBlocked(filteredIds)
      if (finalIds.length === 0) continue

      for (const id of finalIds) excludeSet.add(id)

      const batchPromises = finalIds.map((userId) =>
        this.createNotificationFromEvent(gameFollowEvent, userId),
      )
      await Promise.allSettled(batchPromises)
    }
  }

  private async getUsersForEvent(eventData: NotificationEventData): Promise<string[]> {
    const userIds: string[] = []

    switch (eventData.eventType) {
      case 'listing.verified': {
        if (eventData.payload?.listingId) {
          const listing = await prisma.listing.findUnique({
            where: { id: eventData.payload.listingId },
            select: { authorId: true },
          })
          if (listing?.authorId) userIds.push(listing.authorId)
        }
        break
      }
      case 'listing.commented':
      case 'listing.voted': {
        const reportType = eventData.entityType === 'pcListing' ? 'pc' : 'handheld'
        const reportId =
          reportType === 'pc' ? eventData.payload?.pcListingId : eventData.payload?.listingId
        if (reportId && eventData.triggeredBy) {
          const authorId = await this.recipientRepository.findReportAuthor(reportType, reportId)
          if (authorId && authorId !== eventData.triggeredBy) {
            userIds.push(authorId)
          }
        }
        break
      }

      case 'comment.voted':
      case 'comment.upvoted':
      case 'comment.downvoted':
      case 'comment.created':
      case 'comment.replied': {
        const reportType = getReportTypeForEvent(eventData)
        if (eventData.payload?.commentId && eventData.triggeredBy) {
          const authorId = await this.recipientRepository.findCommentAuthor(
            reportType,
            eventData.payload.commentId,
          )
          if (authorId && authorId !== eventData.triggeredBy) {
            userIds.push(authorId)
          }
        }
        if (
          eventData.eventType === 'comment.replied' &&
          eventData.payload?.parentId &&
          eventData.triggeredBy
        ) {
          const parentAuthorId = await this.recipientRepository.findCommentAuthor(
            reportType,
            eventData.payload.parentId,
          )
          if (parentAuthorId && parentAuthorId !== eventData.triggeredBy) {
            userIds.push(parentAuthorId)
          }
        }
        break
      }

      case 'listing.created':
        // Hardware-match notifications are sent on approval, not creation
        break

      case 'user.mentioned':
        if (eventData.payload?.userId) {
          userIds.push(eventData.payload.userId)
        }
        break

      case 'user.banned':
      case 'user.unbanned':
      case 'user.role_changed':
      case 'developer.verified':
        if (eventData.payload?.userId) {
          userIds.push(eventData.payload.userId)
        }
        break

      case 'report.created':
        {
          const systemUsers = await prisma.user.findMany({
            where: {
              role: { in: this.systemRoles },
            },
            select: { id: true },
          })
          userIds.push(...systemUsers.map((u) => u.id))
        }
        break

      case 'report.status_changed':
        if (eventData.payload?.userId) {
          userIds.push(eventData.payload.userId)
        }
        break

      case 'listing.approved':
        if (eventData.payload?.listingId) {
          const listing = await prisma.listing.findUnique({
            where: { id: eventData.payload.listingId },
            select: { authorId: true, deviceId: true, device: { select: { socId: true } } },
          })
          if (listing?.authorId) {
            userIds.push(listing.authorId)
          }
        }
        break

      case 'pcListing.approved':
        if (eventData.payload?.pcListingId) {
          const pcListing = await prisma.pcListing.findUnique({
            where: { id: eventData.payload.pcListingId },
            select: { authorId: true },
          })
          if (pcListing?.authorId) {
            userIds.push(pcListing.authorId)
          }
        }
        break

      case 'listing.rejected':
        if (eventData.payload?.listingId) {
          const listing = await prisma.listing.findUnique({
            where: { id: eventData.payload.listingId },
            select: { authorId: true },
          })
          if (listing?.authorId) {
            userIds.push(listing.authorId)
          }
        }
        break

      case 'pcListing.rejected':
        if (eventData.payload?.pcListingId) {
          const pcListing = await prisma.pcListing.findUnique({
            where: { id: eventData.payload.pcListingId },
            select: { authorId: true },
          })
          if (pcListing?.authorId) {
            userIds.push(pcListing.authorId)
          }
        }
        break

      case 'game_follow.new_listing':
      case 'game_follow.new_pc_listing':
        // Synthetic events created internally by notifyGameFollowers — no direct recipients
        break

      case 'comment.deleted':
        // Do not notify anyone for deletes (avoid moderator spam)
        break

      default:
        // Unknown events: do not notify anyone by default
        break
    }

    if (eventData.triggeredBy && !eventData.includeTriggeredBy) {
      const actorId = eventData.triggeredBy
      for (let i = userIds.length - 1; i >= 0; i--) {
        if (userIds[i] === actorId) userIds.splice(i, 1)
      }
    }

    const afterBanFilter = await this.filterBannedUsers(userIds)
    if (!BLOCK_FILTERED_EVENTS.has(eventData.eventType)) return afterBanFilter

    return await this.filterBlockedUsers(afterBanFilter, eventData.triggeredBy)
  }

  private async getUsersWithMatchingPreferences(
    payload: NotificationEventPayload,
  ): Promise<{ id: string }[]> {
    const where: Prisma.UserWhereInput = {
      settings: { notifyOnNewListings: true },
    }

    if (payload.deviceId) where.devicePreferences = { some: { deviceId: payload.deviceId } }

    if (payload.socId) where.socPreferences = { some: { socId: payload.socId } }

    return prisma.user.findMany({ where, select: { id: true } })
  }

  private async filterBannedUsers(userIds: string[]): Promise<string[]> {
    if (userIds.length === 0) return []

    try {
      const bannedUserIds = await prisma.userBan.findMany({
        where: {
          userId: { in: userIds },
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: { userId: true },
      })

      const bannedUserIdsSet = new Set(bannedUserIds.map((ban) => ban.userId))

      const filteredUserIds = userIds.filter((userId) => !bannedUserIdsSet.has(userId))

      if (bannedUserIds.length > 0) {
        console.log(`Filtered out ${bannedUserIds.length} banned users from notification targeting`)
      }

      return filteredUserIds
    } catch (error) {
      console.error('Error filtering banned users from notifications:', error)
      return userIds
    }
  }

  private async filterBlockedUsers(
    userIds: string[],
    subjectUserId: string | null | undefined,
  ): Promise<string[]> {
    if (userIds.length === 0) return userIds
    const withoutBlocked = await this.blockFilterFor(subjectUserId)
    return withoutBlocked(userIds)
  }

  /**
   * Removes recipients who do not see `subjectUserId`. Fails closed: if blocks cannot be read,
   * every recipient is dropped, since a missed social notification is harmless and one from a
   * blocked user is not.
   */
  private async blockFilterFor(
    subjectUserId: string | null | undefined,
  ): Promise<(userIds: string[]) => string[]> {
    if (!subjectUserId) return (userIds) => userIds

    try {
      const hidden = new Set(await this.userBlocks.viewersHiding(subjectUserId))
      if (hidden.size === 0) return (userIds) => userIds

      return (userIds) => {
        const filtered = userIds.filter((id) => !hidden.has(id))
        if (filtered.length < userIds.length) {
          logger.log(
            `Filtered out ${userIds.length - filtered.length} block partners from notification targeting`,
          )
        }
        return filtered
      }
    } catch (error) {
      logger.error('Error reading blocks for notification targeting; withholding them:', error)
      return () => []
    }
  }

  private async checkForDuplicateNotification(
    userId: string,
    notificationType: NotificationType,
    metadata: Record<string, unknown> | undefined,
  ): Promise<boolean> {
    try {
      const deduplicationWindows: Partial<Record<NotificationType, number>> = {
        [NotificationType.LISTING_APPROVED]: ms.hours(1),
        [NotificationType.LISTING_REJECTED]: ms.hours(1),
        [NotificationType.LISTING_COMMENT]: ms.minutes(5),
        [NotificationType.LISTING_VOTE_UP]: ms.minutes(15),
        [NotificationType.LISTING_VOTE_DOWN]: ms.minutes(15),
        [NotificationType.COMMENT_REPLY]: ms.minutes(5),
        [NotificationType.USER_MENTION]: ms.minutes(5),
        [NotificationType.NEW_DEVICE_LISTING]: ms.minutes(30),
        [NotificationType.GAME_ADDED]: ms.hours(1),
        [NotificationType.EMULATOR_UPDATED]: ms.hours(1),
        [NotificationType.ROLE_CHANGED]: ms.hours(1),
        [NotificationType.CONTENT_FLAGGED]: ms.hours(1),
        [NotificationType.MAINTENANCE_NOTICE]: ms.days(1),
        [NotificationType.FEATURE_ANNOUNCEMENT]: ms.days(1),
        [NotificationType.NEW_SOC_LISTING]: ms.minutes(30),
        [NotificationType.POLICY_UPDATE]: ms.days(1),
        [NotificationType.ACCOUNT_WARNING]: ms.hours(1),
        [NotificationType.FOLLOWED_GAME_NEW_LISTING]: ms.minutes(30),
        [NotificationType.FOLLOWED_GAME_NEW_PC_LISTING]: ms.minutes(30),
      }

      const windowMs = deduplicationWindows[notificationType] || ms.minutes(30)
      const windowStart = new Date(Date.now() - windowMs)

      const target = getDeduplicationTarget(metadata)

      const recentNotifications = await prisma.notification.findMany({
        where: {
          userId,
          type: notificationType,
          createdAt: { gte: windowStart },
        },
        select: { metadata: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      })

      const isDuplicate = recentNotifications.some((notification) => {
        if (!target) return true
        if (notification.metadata === null) return false
        return readStoredMetadata(notification.metadata)?.[target.key] === target.value
      })

      if (isDuplicate) {
        logger.log(
          `Duplicate notification detected for user ${userId}, type ${notificationType}, within ${windowMs / 1000}s window`,
        )
      }

      return isDuplicate
    } catch (error) {
      console.error('Error checking for duplicate notifications:', error)
      return false
    }
  }

  private async enrichContextWithData(
    eventData: NotificationEventData,
    notificationType: NotificationType,
  ): Promise<TemplateContext> {
    const context: TemplateContext = {}
    const payload = eventData.payload || {}

    try {
      if (eventData.triggeredBy) {
        const user = await prisma.user.findUnique({
          where: { id: eventData.triggeredBy },
          select: { name: true },
        })
        context.userName = user?.name || undefined
      }

      if (payload.listingId) {
        const listing = await prisma.listing.findUnique({
          where: { id: payload.listingId },
          include: {
            game: { select: { title: true, id: true } },
            device: {
              select: {
                modelName: true,
                id: true,
                brand: { select: { name: true } },
              },
            },
            emulator: { select: { name: true, id: true } },
          },
        })

        if (listing) {
          context.listingId = listing.id
          context.listingTitle = listing.game.title
          context.gameTitle = listing.game.title
          context.gameId = listing.game.id
          context.deviceName = `${listing.device.brand.name} ${listing.device.modelName}`
          context.deviceId = listing.device.id
          context.emulatorName = listing.emulator.name
          context.emulatorId = listing.emulator.id
        }
      }

      if (payload.pcListingId && !context.listingId) {
        const pcListing = await prisma.pcListing.findUnique({
          where: { id: payload.pcListingId },
          include: {
            game: { select: { title: true, id: true } },
            cpu: { select: { modelName: true, brand: { select: { name: true } } } },
            gpu: { select: { modelName: true, brand: { select: { name: true } } } },
            emulator: { select: { name: true, id: true } },
          },
        })

        if (pcListing) {
          context.pcListingId = payload.pcListingId
          context.listingTitle = pcListing.game.title
          context.gameTitle = pcListing.game.title
          context.gameId = pcListing.game.id
          context.pcHardwareName = [
            `${pcListing.cpu.brand.name} ${pcListing.cpu.modelName}`,
            pcListing.gpu
              ? `${pcListing.gpu.brand.name} ${pcListing.gpu.modelName}`
              : 'integrated graphics',
          ].join(' / ')
          context.emulatorName = pcListing.emulator.name
          context.emulatorId = pcListing.emulator.id
        }
      }

      const isCommentNotification = COMMENT_NOTIFICATION_TYPES.has(notificationType)

      if (payload.commentId && isCommentNotification && context.pcListingId) {
        const pcComment = await prisma.pcListingComment.findUnique({
          where: { id: payload.commentId },
          select: { id: true, content: true, parentId: true },
        })

        if (pcComment) {
          context.commentId = pcComment.id
          context.commentText = pcComment.content
          context.parentCommentId = pcComment.parentId ?? undefined
        }
      } else if (payload.commentId && isCommentNotification) {
        const comment = await prisma.comment.findUnique({
          where: { id: payload.commentId },
          select: {
            id: true,
            content: true,
            listingId: true,
            parentId: true,
          },
        })

        if (comment) {
          context.commentId = comment.id
          context.commentText = comment.content
          context.listingId = comment.listingId
          context.parentCommentId = comment.parentId || undefined

          if (!context.listingTitle && comment.listingId) {
            const listing = await prisma.listing.findUnique({
              where: { id: comment.listingId },
              include: {
                game: { select: { title: true } },
              },
            })
            if (listing) {
              context.listingTitle = listing.game.title
              context.listingId = listing.id
            }
          }
        }
      }

      if (payload.gameId) {
        const game = await prisma.game.findUnique({
          where: { id: payload.gameId },
          select: { title: true, id: true },
        })
        if (game) {
          context.gameId = game.id
          context.gameTitle = game.title
        }
      }

      if (payload.deviceId && notificationType === NotificationType.NEW_DEVICE_LISTING) {
        const device = await prisma.device.findUnique({
          where: { id: payload.deviceId },
          include: {
            brand: { select: { name: true } },
          },
        })
        if (device) {
          context.deviceId = device.id
          context.deviceName = `${device.brand.name} ${device.modelName}`
        }
      }

      if (payload.socId && notificationType === NotificationType.NEW_SOC_LISTING) {
        const soc = await prisma.soC.findUnique({
          where: { id: payload.socId },
          select: { id: true, name: true, manufacturer: true },
        })
        if (soc) {
          context.socId = soc.id
          context.socName = `${soc.manufacturer} ${soc.name}`
        }
      }

      if (payload.emulatorId) {
        const emulator = await prisma.emulator.findUnique({
          where: { id: payload.emulatorId },
          select: { id: true, name: true },
        })
        if (emulator) {
          context.emulatorId = emulator.id
          context.emulatorName = emulator.name
        }
      }

      if (notificationType === NotificationType.ROLE_CHANGED) {
        context.oldRole = payload.oldRole as string
        context.newRole = payload.newRole as string
        context.changedAt = payload.changedAt as string

        if (payload.changedBy) {
          const changer = await prisma.user.findUnique({
            where: { id: payload.changedBy as string },
            select: { name: true },
          })
          context.changedBy = changer?.name || undefined
        }
      }

      if (
        notificationType === NotificationType.LISTING_APPROVED ||
        notificationType === NotificationType.LISTING_REJECTED
      ) {
        if (payload.approvedBy) {
          const approver = await prisma.user.findUnique({
            where: { id: payload.approvedBy as string },
            select: { name: true },
          })
          context.approvedBy = approver?.name || undefined
        }
        if (payload.rejectedBy) {
          const rejector = await prisma.user.findUnique({
            where: { id: payload.rejectedBy as string },
            select: { name: true },
          })
          context.rejectedBy = rejector?.name || undefined
        }
        context.rejectionReason = payload.rejectionReason as string
        context.approvedAt = payload.approvedAt as string
        context.rejectedAt = payload.rejectedAt as string
      }

      if (
        notificationType === NotificationType.USER_BANNED ||
        notificationType === NotificationType.USER_UNBANNED
      ) {
        context.warningReason = payload.reason as string
        context.duration = payload.duration as string
        context.changedAt = payload.changedAt as string
        if (payload.issuedBy) {
          const issuer = await prisma.user.findUnique({
            where: { id: payload.issuedBy as string },
            select: { name: true },
          })
          context.issuedBy = issuer?.name || undefined
        }
      }

      if (
        notificationType === NotificationType.REPORT_CREATED ||
        notificationType === NotificationType.REPORT_STATUS_CHANGED
      ) {
        context.reportId = payload.reportId
        context.reportReason = payload.reportReason
        if (typeof payload.status === 'string') context.status = payload.status
        if (typeof payload.actionUrl === 'string') context.actionUrl = payload.actionUrl
      }

      if (notificationType === NotificationType.VERIFIED_DEVELOPER && payload.emulatorId) {
        const emulator = await prisma.emulator.findUnique({
          where: { id: payload.emulatorId as string },
          select: { id: true, name: true },
        })
        if (emulator) {
          context.emulatorId = emulator.id
          context.emulatorName = emulator.name
        }
      }

      if (
        (notificationType === NotificationType.LISTING_UPVOTED ||
          notificationType === NotificationType.LISTING_VOTE_UP ||
          notificationType === NotificationType.LISTING_VOTE_DOWN ||
          notificationType === NotificationType.LISTING_DOWNVOTED) &&
        typeof payload.voteValue === 'boolean'
      ) {
        context.voteValue = payload.voteValue
      }

      Object.keys(payload).forEach((key) => {
        if (!context[key]) {
          context[key] = payload[key]
        }
      })
    } catch (error) {
      console.error('Error enriching notification context:', error)
    }

    return context
  }

  getBatchingQueueStatus() {
    return notificationBatchingService.getQueueStatus()
  }
}

export const notificationService = new NotificationService()
