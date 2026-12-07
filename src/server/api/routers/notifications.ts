import { NotificationInboxService } from '@/features/notifications/server/inbox/notification-inbox.service'
import { canonicalNotificationType } from '@/features/notifications/shared/notification-types'
import { NotificationInboxPageSchema } from '@/features/notifications/shared/notifications.schemas'
import {
  BulkUpdateNotificationPreferencesSchema,
  CreateSystemNotificationSchema,
  DeleteNotificationSchema,
  GetListingPreferencesSchema,
  GetNotificationsSchema,
  MarkAsReadSchema,
  UpdateListingNotificationPreferenceSchema,
  UpdateNotificationPreferenceSchema,
} from '@/schemas/notification'
import { adminProcedure, createTRPCRouter, protectedProcedure } from '@/server/api/trpc'
import { NotificationOutboxRepository } from '@/server/notifications/events/notification-outbox.repository'
import { NotificationPreferencesRepository } from '@/server/repositories/notification-preferences.repository'
import { NotificationEventType } from '@orm/client'

export const notificationsRouter = createTRPCRouter({
  get: protectedProcedure
    .input(GetNotificationsSchema)
    .output(NotificationInboxPageSchema)
    .query(async ({ ctx, input }) =>
      new NotificationInboxService(ctx.prisma).list(ctx.session.user.id, input),
    ),

  getUnreadCount: protectedProcedure.query(async ({ ctx }) =>
    new NotificationInboxService(ctx.prisma).unreadCount(ctx.session.user.id),
  ),

  markAsRead: protectedProcedure.input(MarkAsReadSchema).mutation(async ({ ctx, input }) => {
    await new NotificationInboxService(ctx.prisma).markRead(
      ctx.session.user.id,
      input.notificationId,
    )
    return { success: true }
  }),

  markAllAsRead: protectedProcedure.mutation(async ({ ctx }) => {
    await new NotificationInboxService(ctx.prisma).markAllRead(ctx.session.user.id)
    return { success: true }
  }),

  delete: protectedProcedure.input(DeleteNotificationSchema).mutation(async ({ ctx, input }) => {
    await new NotificationInboxService(ctx.prisma).delete(ctx.session.user.id, input.notificationId)
    return { success: true }
  }),

  getPreferences: protectedProcedure.query(async ({ ctx }) => {
    const repo = new NotificationPreferencesRepository(ctx.prisma)
    return repo.list(ctx.session.user.id)
  }),

  updatePreference: protectedProcedure
    .input(UpdateNotificationPreferenceSchema)
    .mutation(async ({ ctx, input }) => {
      await new NotificationPreferencesRepository(ctx.prisma).upsertPreference(
        ctx.session.user.id,
        canonicalNotificationType(input.type),
        { inAppEnabled: input.inAppEnabled, emailEnabled: input.emailEnabled },
      )
      return { success: true }
    }),

  bulkUpdatePreferences: protectedProcedure
    .input(BulkUpdateNotificationPreferencesSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new NotificationPreferencesRepository(ctx.prisma)
      await Promise.all(
        input.types.map((type) =>
          repo.upsertPreference(ctx.session.user.id, canonicalNotificationType(type), {
            inAppEnabled: input.inAppEnabled,
            emailEnabled: input.emailEnabled,
          }),
        ),
      )
      return { success: true }
    }),

  getListingPreferences: protectedProcedure
    .input(GetListingPreferencesSchema)
    .query(async ({ ctx, input }) => {
      const repo = new NotificationPreferencesRepository(ctx.prisma)
      const preference = await repo.getListingPreference(ctx.session.user.id, input.listingId)
      return preference ?? { isEnabled: true }
    }),

  updateListingPreference: protectedProcedure
    .input(UpdateListingNotificationPreferenceSchema)
    .mutation(async ({ ctx, input }) => {
      await new NotificationPreferencesRepository(ctx.prisma).upsertListingPreference(
        ctx.session.user.id,
        input.listingId,
        input.isEnabled,
      )
      return { success: true }
    }),

  createSystemNotification: adminProcedure
    .input(CreateSystemNotificationSchema)
    .mutation(async ({ ctx, input }) => {
      await new NotificationOutboxRepository(ctx.prisma).record({
        type: NotificationEventType.ANNOUNCEMENT,
        actorId: ctx.session.user.id,
        subjectType: null,
        subjectId: null,
        params: {
          notificationType: input.type,
          title: input.title,
          message: input.message,
          actionUrl: input.actionUrl ?? null,
        },
      })
      return { success: true }
    }),

  getNotificationStats: protectedProcedure.query(async ({ ctx }) =>
    new NotificationInboxService(ctx.prisma).stats(ctx.session.user.id),
  ),
})
