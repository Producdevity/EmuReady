import { z } from 'zod'
import { createNotificationInboxService } from '@/features/notifications/server/inbox/notification-inbox.service'
import { listNotificationPreferenceItems } from '@/features/notifications/server/preferences/notification-preference.policy'
import { canonicalNotificationType } from '@/features/notifications/shared/notification-types'
import {
  NotificationInboxPageSchema,
  NotificationStatsSchema,
  ReportNotificationPreferenceSchema,
} from '@/features/notifications/shared/notifications.schemas'
import { MutationSuccessSchema } from '@/schemas/common'
import {
  BulkUpdateNotificationPreferencesSchema,
  CreateSystemNotificationSchema,
  DeleteNotificationSchema,
  GetListingPreferencesSchema,
  GetNotificationsSchema,
  MarkAsReadSchema,
  NotificationPreferenceItemListSchema,
  NotificationPreferenceListSchema,
  UpdateListingNotificationPreferenceSchema,
  UpdateNotificationPreferenceSchema,
} from '@/schemas/notification'
import { adminProcedure, createTRPCRouter, protectedProcedure } from '@/server/api/trpc'
import { recordAnnouncement } from '@/server/notifications/events/broadcast-events'
import { NotificationPreferencesRepository } from '@/server/repositories/notification-preferences.repository'

export const notificationsRouter = createTRPCRouter({
  get: protectedProcedure
    .input(GetNotificationsSchema)
    .output(NotificationInboxPageSchema)
    .query(async ({ ctx, input }) =>
      createNotificationInboxService(ctx.prisma).list(ctx.session.user.id, input),
    ),

  getUnreadCount: protectedProcedure
    .output(z.number().int())
    .query(async ({ ctx }) =>
      createNotificationInboxService(ctx.prisma).unreadCount(ctx.session.user.id),
    ),

  markAsRead: protectedProcedure
    .input(MarkAsReadSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await createNotificationInboxService(ctx.prisma).markRead(
        ctx.session.user.id,
        input.notificationId,
      )
      return { success: true as const }
    }),

  markAllAsRead: protectedProcedure.output(MutationSuccessSchema).mutation(async ({ ctx }) => {
    await createNotificationInboxService(ctx.prisma).markAllRead(ctx.session.user.id)
    return { success: true as const }
  }),

  delete: protectedProcedure
    .input(DeleteNotificationSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await createNotificationInboxService(ctx.prisma).delete(
        ctx.session.user.id,
        input.notificationId,
      )
      return { success: true as const }
    }),

  getPreferenceItems: protectedProcedure
    .output(NotificationPreferenceItemListSchema)
    .query(({ ctx }) => listNotificationPreferenceItems(ctx.session.user.role)),

  getPreferences: protectedProcedure
    .output(NotificationPreferenceListSchema)
    .query(async ({ ctx }) =>
      new NotificationPreferencesRepository(ctx.prisma).list(ctx.session.user.id),
    ),

  updatePreference: protectedProcedure
    .input(UpdateNotificationPreferenceSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await new NotificationPreferencesRepository(ctx.prisma).upsertPreference(
        ctx.session.user.id,
        canonicalNotificationType(input.type),
        { inAppEnabled: input.inAppEnabled, emailEnabled: input.emailEnabled },
      )
      return { success: true as const }
    }),

  bulkUpdatePreferences: protectedProcedure
    .input(BulkUpdateNotificationPreferencesSchema)
    .output(MutationSuccessSchema)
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
      return { success: true as const }
    }),

  getListingPreferences: protectedProcedure
    .input(GetListingPreferencesSchema)
    .output(ReportNotificationPreferenceSchema)
    .query(async ({ ctx, input }) => {
      const repo = new NotificationPreferencesRepository(ctx.prisma)
      const preference = await repo.getListingPreference(ctx.session.user.id, input.listingId)
      return preference ?? { isEnabled: true }
    }),

  updateListingPreference: protectedProcedure
    .input(UpdateListingNotificationPreferenceSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await new NotificationPreferencesRepository(ctx.prisma).upsertListingPreference(
        ctx.session.user.id,
        input.listingId,
        input.isEnabled,
      )
      return { success: true as const }
    }),

  createSystemNotification: adminProcedure
    .input(CreateSystemNotificationSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await recordAnnouncement(ctx.prisma, {
        actorId: ctx.session.user.id,
        notificationType: input.type,
        title: input.title,
        message: input.message,
        actionUrl: input.actionUrl ?? null,
      })
      return { success: true as const }
    }),

  getNotificationStats: protectedProcedure
    .output(NotificationStatsSchema)
    .query(async ({ ctx }) =>
      createNotificationInboxService(ctx.prisma).stats(ctx.session.user.id),
    ),
})
