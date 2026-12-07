import { z } from 'zod'
import { PaginationResultSchema } from '@/schemas/pagination'
import { NotificationCategory, NotificationType } from '@orm'

export const NotificationInboxItemSchema = z.object({
  id: z.string(),
  type: z.nativeEnum(NotificationType),
  category: z.nativeEnum(NotificationCategory),
  title: z.string(),
  message: z.string(),
  actionUrl: z.string().nullable(),
  // Only legacy rows carry metadata; removed in phase 2 of EMU-86.
  metadata: z.unknown(),
  isRead: z.boolean(),
  createdAt: z.date(),
})

export const NotificationInboxPageSchema = z.object({
  notifications: z.array(NotificationInboxItemSchema),
  pagination: PaginationResultSchema,
})

export const MobileNotificationSchema = NotificationInboxItemSchema.pick({
  id: true,
  title: true,
  message: true,
  type: true,
  isRead: true,
  createdAt: true,
  actionUrl: true,
})

export const MobileNotificationPageSchema = z.object({
  notifications: z.array(MobileNotificationSchema),
  pagination: PaginationResultSchema,
})

export type NotificationInboxItem = z.output<typeof NotificationInboxItemSchema>
