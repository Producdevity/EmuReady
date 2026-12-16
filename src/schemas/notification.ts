import { z } from 'zod'
import { PAGINATION } from '@/data/constants'
import { announcementNotificationTypeSchema } from '@/features/notifications/shared/notification-events.schemas'
import {
  InternalPathSchema,
  NotificationIdSchema,
  NotificationPreferenceItemSchema,
  NotificationPreferenceSchema,
} from '@/features/notifications/shared/notifications.schemas'
import { refinePaginationOffset } from '@/schemas/pagination'
import { NotificationCategory, NotificationType } from '@orm'

export const GetNotificationsSchema = z
  .object({
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    page: z.number().int().min(1).optional(),
    isRead: z.boolean().optional(),
    category: z.enum(NotificationCategory).optional(),
  })
  .superRefine(refinePaginationOffset)

export const NotificationPreferenceListSchema = z.array(NotificationPreferenceSchema)

export const NotificationPreferenceItemListSchema = z.array(NotificationPreferenceItemSchema)

export const UpdateNotificationPreferenceSchema = z.object({
  type: z.enum(NotificationType),
  inAppEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
})

export const BulkUpdateNotificationPreferencesSchema = z.object({
  types: z.array(z.enum(NotificationType)).min(1).max(50),
  inAppEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
})

export const UpdateListingNotificationPreferenceSchema = z.object({
  listingId: z.uuid(),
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
  listingId: z.uuid(),
})
