import { z } from 'zod'
import { PaginationResultSchema } from '@/schemas/pagination'
import { NotificationCategory, NotificationType } from '@orm'

const NotificationInboxItemSchema = z.object({
  id: z.string(),
  type: z.enum(NotificationType),
  category: z.enum(NotificationCategory),
  title: z.string(),
  message: z.string(),
  actionUrl: z.string().nullable(),
  // Only legacy rows carry metadata; removed in phase 2 of EMU-86.
  metadata: z.unknown(),
  isRead: z.boolean(),
  createdAt: z.date(),
})

const OptionalIdSchema = z.string().optional().catch(undefined)

export const LegacyNotificationMetadataSchema = z
  .object({ listingId: OptionalIdSchema, gameId: OptionalIdSchema, userId: OptionalIdSchema })
  .catch({})

export const NotificationInboxPageSchema = z.object({
  notifications: z.array(NotificationInboxItemSchema),
  pagination: PaginationResultSchema,
})

const MobileNotificationSchema = NotificationInboxItemSchema.pick({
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

export const NotificationIdSchema = z.uuid()

// A path on this site, such as /games/abc. Protocol-relative and absolute URLs are rejected.
export const InternalPathSchema = z
  .string()
  .max(2048)
  .regex(/^\/(?![/\\])\S*$/, 'Must be a path on this site, starting with /')

export const NotificationStatsSchema = z.object({
  total: z.number().int(),
  unread: z.number().int(),
  byCategory: z.record(z.string(), z.number().int()),
})

export const NotificationPreferenceSchema = z.object({
  type: z.enum(NotificationType),
  inAppEnabled: z.boolean(),
  emailEnabled: z.boolean(),
})

export const NotificationPreferenceItemSchema = z.object({
  type: z.enum(NotificationType),
  label: z.string(),
  description: z.string(),
})

export const MobileNotificationPreferenceTypeSchema = z.object({
  type: z.enum(NotificationType),
  category: z.enum(NotificationCategory),
  label: z.string(),
  defaultInAppEnabled: z.boolean(),
  defaultEmailEnabled: z.boolean(),
})
