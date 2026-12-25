import * as z from 'zod'
import { ListingType, PublicAuthorSchema } from '@/schemas/common'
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

const NotificationDetailsSchema = z.object({
  /** The person who acted last, for kinds that name them. */
  actor: PublicAuthorSchema.nullable(),
  actorCount: z.number().int(),
  game: z
    .object({
      id: z.string(),
      title: z.string(),
      boxartUrl: z.string().nullable(),
      bannerUrl: z.string().nullable(),
      imageUrl: z.string().nullable(),
    })
    .nullable(),
  report: z
    .object({
      type: ListingType,
      id: z.string(),
      gameTitle: z.string(),
      hardware: z.string(),
    })
    .nullable(),
  /** The newest comment on the reader's report or comment, while the reader can still see it. */
  comment: z.object({ id: z.string(), content: z.string() }).nullable(),
  /** Why a report was rejected or deleted. */
  reason: z.string().nullable(),
})

const DetailedNotificationSchema = NotificationInboxItemSchema.extend({
  details: NotificationDetailsSchema,
})

export const NotificationInboxPageSchema = z.object({
  notifications: z.array(DetailedNotificationSchema),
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

export type NotificationDetails = z.output<typeof NotificationDetailsSchema>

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
