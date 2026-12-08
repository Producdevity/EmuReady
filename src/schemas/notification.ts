import { z } from 'zod'
import { PAGINATION } from '@/data/constants'
import { announcementNotificationTypeSchema } from '@/features/notifications/shared/notification-events.schemas'
import {
  InternalPathSchema,
  NotificationIdSchema,
} from '@/features/notifications/shared/notifications.schemas'
import { refinePaginationOffset } from '@/schemas/pagination'
import { NotificationCategory, NotificationType } from '@orm'

export const GetNotificationsSchema = z
  .object({
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    offset: z.number().int().safe().min(0).optional(),
    page: z.number().int().safe().min(1).optional(),
    isRead: z.boolean().optional(),
    category: z.nativeEnum(NotificationCategory).optional(),
  })
  .superRefine(refinePaginationOffset)

export const UpdateNotificationPreferenceSchema = z.object({
  type: z.nativeEnum(NotificationType),
  inAppEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
})

export const BulkUpdateNotificationPreferencesSchema = z.object({
  types: z.array(z.nativeEnum(NotificationType)).min(1).max(50),
  inAppEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
})

export const UpdateListingNotificationPreferenceSchema = z.object({
  listingId: z.string().uuid(),
  isEnabled: z.boolean(),
})

export const CreateSystemNotificationSchema = z.object({
  title: z.string().max(255),
  message: z.string(),
  actionUrl: InternalPathSchema.optional(),
  type: announcementNotificationTypeSchema,
})

export const MarkAsReadSchema = z.object({
  notificationId: NotificationIdSchema,
})

export const DeleteNotificationSchema = z.object({
  notificationId: NotificationIdSchema,
})

export const GetListingPreferencesSchema = z.object({
  listingId: z.string().uuid(),
})
