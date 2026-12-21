import { isInAppEnabledByDefault } from '@/features/notifications/shared/notification-types'
import { BaseRepository } from './base.repository'
import type { NotificationType, Prisma } from '@orm/client'

interface PreferenceChanges {
  inAppEnabled?: boolean
  emailEnabled?: boolean
}

export class NotificationPreferencesRepository extends BaseRepository {
  static readonly selects = {
    default: {
      id: true,
      userId: true,
      type: true,
      inAppEnabled: true,
      emailEnabled: true,
    } satisfies Prisma.NotificationPreferenceSelect,
  } as const

  async list(userId: string) {
    return this.handleDatabaseOperation(
      () =>
        this.prisma.notificationPreference.findMany({
          where: { userId },
          select: NotificationPreferencesRepository.selects.default,
          orderBy: { type: this.sortOrder },
        }),
      'NotificationPreference',
    )
  }

  async upsertPreference(userId: string, type: NotificationType, preferences: PreferenceChanges) {
    return this.handleDatabaseOperation(
      () => this.upsert(userId, type, preferences),
      'NotificationPreference',
    )
  }

  async upsertPreferences(
    userId: string,
    types: NotificationType[],
    preferences: PreferenceChanges,
  ) {
    return this.handleDatabaseOperation(
      () => this.prisma.$transaction(types.map((type) => this.upsert(userId, type, preferences))),
      'NotificationPreference',
    )
  }

  async getListingPreference(userId: string, listingId: string) {
    return this.handleDatabaseOperation(
      () =>
        this.prisma.listingNotificationPreference.findUnique({
          where: { userId_listingId: { userId, listingId } },
        }),
      'ListingNotificationPreference',
    )
  }

  async upsertListingPreference(userId: string, listingId: string, isEnabled: boolean) {
    return this.handleDatabaseOperation(
      () =>
        this.prisma.listingNotificationPreference.upsert({
          where: { userId_listingId: { userId, listingId } },
          update: { isEnabled },
          create: { userId, listingId, isEnabled },
        }),
      'ListingNotificationPreference',
    )
  }

  private upsert(userId: string, type: NotificationType, preferences: PreferenceChanges) {
    return this.prisma.notificationPreference.upsert({
      where: { userId_type: { userId, type } },
      update: preferences,
      create: {
        userId,
        type,
        inAppEnabled: preferences.inAppEnabled ?? isInAppEnabledByDefault(type),
        emailEnabled: preferences.emailEnabled ?? false,
      },
    })
  }
}
