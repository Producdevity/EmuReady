import { z } from 'zod'
import { createNotificationInboxService } from '@/features/notifications/server/inbox/notification-inbox.service'
import { listNotificationPreferenceItems } from '@/features/notifications/server/preferences/notification-preference.policy'
import {
  canonicalNotificationType,
  isInAppEnabledByDefault,
  NOTIFICATION_CATEGORY_BY_TYPE,
} from '@/features/notifications/shared/notification-types'
import { MobileNotificationPageSchema } from '@/features/notifications/shared/notifications.schemas'
import { MutationSuccessSchema } from '@/schemas/common'
import {
  GetNotificationsSchema,
  MarkNotificationReadSchema,
  MobileNotificationPreferenceTypeListSchema,
  UpdateNotificationPreferenceMobileSchema,
} from '@/schemas/mobile'
import { NotificationPreferenceListSchema } from '@/schemas/notification'
import { createMobileTRPCRouter, mobileProtectedProcedure } from '@/server/api/mobileContext'
import { NotificationPreferencesRepository } from '@/server/repositories/notification-preferences.repository'

export const mobileNotificationsRouter = createMobileTRPCRouter({
  /** Get notifications with pagination */
  get: mobileProtectedProcedure
    .input(GetNotificationsSchema)
    .output(MobileNotificationPageSchema)
    .query(async ({ ctx, input }) => {
      const page = input?.page ?? 1
      const limit = input?.limit ?? 20
      const result = await createNotificationInboxService(ctx.prisma).list(ctx.session.user.id, {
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

  /** Get unread notification count */
  unreadCount: mobileProtectedProcedure
    .output(z.number().int())
    .query(async ({ ctx }) =>
      createNotificationInboxService(ctx.prisma).unreadCount(ctx.session.user.id),
    ),

  /** Mark notification as read */
  markAsRead: mobileProtectedProcedure
    .input(MarkNotificationReadSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await createNotificationInboxService(ctx.prisma).markRead(
        ctx.session.user.id,
        input.notificationId,
      )
      return { success: true as const }
    }),

  /** Mark all notifications as read */
  markAllAsRead: mobileProtectedProcedure
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx }) => {
      await createNotificationInboxService(ctx.prisma).markAllRead(ctx.session.user.id)
      return { success: true as const }
    }),

  preferences: createMobileTRPCRouter({
    get: mobileProtectedProcedure
      .output(NotificationPreferenceListSchema)
      .query(async ({ ctx }) =>
        new NotificationPreferencesRepository(ctx.prisma).list(ctx.session.user.id),
      ),
    types: createMobileTRPCRouter({
      get: mobileProtectedProcedure
        .output(MobileNotificationPreferenceTypeListSchema)
        .query(({ ctx }) =>
          listNotificationPreferenceItems(ctx.session.user.role).map((item) => ({
            type: item.type,
            category: NOTIFICATION_CATEGORY_BY_TYPE[item.type],
            label: item.label,
            defaultInAppEnabled: isInAppEnabledByDefault(item.type),
            defaultEmailEnabled: false,
          })),
        ),
    }),
    update: mobileProtectedProcedure
      .input(UpdateNotificationPreferenceMobileSchema)
      .output(MutationSuccessSchema)
      .mutation(async ({ ctx, input }) => {
        await new NotificationPreferencesRepository(ctx.prisma).upsertPreference(
          ctx.session.user.id,
          canonicalNotificationType(input.type),
          { inAppEnabled: input.inAppEnabled, emailEnabled: input.emailEnabled },
        )
        return { success: true as const }
      }),
  }),
})
