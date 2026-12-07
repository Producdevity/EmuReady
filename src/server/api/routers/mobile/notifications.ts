import { NotificationInboxService } from '@/features/notifications/server/inbox/notification-inbox.service'
import {
  canonicalNotificationType,
  NOTIFICATION_CATEGORY_BY_TYPE,
  PREFERENCE_NOTIFICATION_TYPES,
} from '@/features/notifications/shared/notification-types'
import { MobileNotificationPageSchema } from '@/features/notifications/shared/notifications.schemas'
import {
  GetNotificationsSchema,
  MarkNotificationReadSchema,
  UpdateNotificationPreferenceMobileSchema,
} from '@/schemas/mobile'
import { createMobileTRPCRouter, mobileProtectedProcedure } from '@/server/api/mobileContext'
import { NotificationPreferencesRepository } from '@/server/repositories/notification-preferences.repository'
import { formatEnumLabel } from '@/utils/format'
import { NotificationType, Role } from '@orm/client'

export const mobileNotificationsRouter = createMobileTRPCRouter({
  get: mobileProtectedProcedure
    .input(GetNotificationsSchema)
    .output(MobileNotificationPageSchema)
    .query(async ({ ctx, input }) => {
      const page = input?.page ?? 1
      const limit = input?.limit ?? 20
      const result = await new NotificationInboxService(ctx.prisma).list(ctx.session.user.id, {
        page,
        limit,
        isRead: input?.unreadOnly ? false : undefined,
      })
      return {
        notifications: result.notifications.map((notification) => ({
          id: notification.id,
          title: notification.title,
          message: notification.message,
          type: notification.type,
          isRead: notification.isRead,
          createdAt: notification.createdAt,
          actionUrl: notification.actionUrl,
        })),
        pagination: result.pagination,
      }
    }),

  unreadCount: mobileProtectedProcedure.query(async ({ ctx }) =>
    new NotificationInboxService(ctx.prisma).unreadCount(ctx.session.user.id),
  ),

  markAsRead: mobileProtectedProcedure
    .input(MarkNotificationReadSchema)
    .mutation(async ({ ctx, input }) => {
      await new NotificationInboxService(ctx.prisma).markReadStrict(
        ctx.session.user.id,
        input.notificationId,
      )
      return { success: true }
    }),

  markAllAsRead: mobileProtectedProcedure.mutation(async ({ ctx }) => {
    await new NotificationInboxService(ctx.prisma).markAllRead(ctx.session.user.id)
    return { success: true }
  }),

  // Preferences subgroup following cpus-style naming (get/update)
  preferences: createMobileTRPCRouter({
    get: mobileProtectedProcedure.query(async ({ ctx }) => {
      return await ctx.prisma.notificationPreference.findMany({
        where: { userId: ctx.session.user.id },
        orderBy: { type: 'asc' },
      })
    }),
    // Return the available notification types with categories and default behavior
    types: createMobileTRPCRouter({
      get: mobileProtectedProcedure.query(async ({ ctx }) => {
        const defaultsOffForNonModerators = new Set<NotificationType>([
          NotificationType.MAINTENANCE_NOTICE,
          NotificationType.FEATURE_ANNOUNCEMENT,
          NotificationType.POLICY_UPDATE,
        ])

        const isModeratorOrAbove =
          ctx.session.user.role === Role.MODERATOR ||
          ctx.session.user.role === Role.ADMIN ||
          ctx.session.user.role === Role.SUPER_ADMIN

        return PREFERENCE_NOTIFICATION_TYPES.map((type) => ({
          type,
          category: NOTIFICATION_CATEGORY_BY_TYPE[type],
          label: formatEnumLabel(type),
          defaultInAppEnabled: isModeratorOrAbove || !defaultsOffForNonModerators.has(type),
          defaultEmailEnabled: false,
        }))
      }),
    }),
    update: mobileProtectedProcedure
      .input(UpdateNotificationPreferenceMobileSchema)
      .mutation(async ({ ctx, input }) => {
        await new NotificationPreferencesRepository(ctx.prisma).upsertPreference(
          ctx.session.user.id,
          canonicalNotificationType(input.type),
          { inAppEnabled: input.inAppEnabled, emailEnabled: input.emailEnabled },
        )
        return { success: true }
      }),
  }),
})
