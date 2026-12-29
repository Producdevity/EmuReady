import * as z from 'zod'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  NotificationType,
  ReportDeletionReason,
  ReportStatus,
  Role,
} from '@orm'
import { InternalPathSchema } from './notifications.schemas'

const reportSubjectTypeSchema = z.enum([
  NotificationSubjectType.LISTING,
  NotificationSubjectType.PC_LISTING,
])

const commentSubjectTypeSchema = z.enum([
  NotificationSubjectType.COMMENT,
  NotificationSubjectType.PC_COMMENT,
])

const actorIdSchema = z.string().nullable()

const reportEventFields = {
  actorId: actorIdSchema,
  subjectType: reportSubjectTypeSchema,
  subjectId: z.string(),
}

const userEventFields = {
  actorId: actorIdSchema,
  subjectType: z.literal(NotificationSubjectType.USER),
  subjectId: z.string(),
}

export const announcementNotificationTypeSchema = z.enum([
  NotificationType.MAINTENANCE_NOTICE,
  NotificationType.FEATURE_ANNOUNCEMENT,
  NotificationType.POLICY_UPDATE,
])

export const notificationEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(NotificationEventType.LISTING_COMMENTED),
    ...reportEventFields,
    params: z.object({ commentId: z.string() }),
  }),
  z.object({
    type: z.literal(NotificationEventType.COMMENT_REPLIED),
    ...reportEventFields,
    params: z.object({ commentId: z.string(), parentId: z.string() }),
  }),
  z.object({
    type: z.literal(NotificationEventType.LISTING_VOTED),
    ...reportEventFields,
    params: z.object({ value: z.boolean() }),
  }),
  z.object({
    type: z.literal(NotificationEventType.COMMENT_VOTED),
    actorId: actorIdSchema,
    subjectType: commentSubjectTypeSchema,
    subjectId: z.string(),
    params: z.object({ value: z.boolean() }),
  }),
  z.object({
    type: z.literal(NotificationEventType.LISTING_APPROVED),
    ...reportEventFields,
    params: z.object({}),
  }),
  z.object({
    type: z.literal(NotificationEventType.LISTING_PUBLISHED),
    ...reportEventFields,
    params: z.object({}),
  }),
  z.object({
    type: z.literal(NotificationEventType.LISTING_REJECTED),
    ...reportEventFields,
    params: z.object({ reason: z.string().nullable() }),
  }),
  z.object({
    type: z.literal(NotificationEventType.LISTING_DELETED),
    ...reportEventFields,
    params: z.object({ reason: z.enum(ReportDeletionReason) }),
  }),
  z.object({
    type: z.literal(NotificationEventType.LISTING_DEVELOPER_VERIFIED),
    ...reportEventFields,
    params: z.object({}),
  }),
  z.object({
    type: z.literal(NotificationEventType.ABUSE_REPORT_CREATED),
    ...reportEventFields,
    subjectType: z.union([reportSubjectTypeSchema, z.literal(NotificationSubjectType.USER)]),
    params: z.object({ abuseReportId: z.string() }),
  }),
  z.object({
    type: z.literal(NotificationEventType.ABUSE_REPORT_RESOLVED),
    ...reportEventFields,
    params: z.object({
      abuseReportId: z.string(),
      reporterId: z.string(),
      status: z.enum(ReportStatus),
    }),
  }),
  z.object({
    type: z.literal(NotificationEventType.USER_ROLE_CHANGED),
    ...userEventFields,
    params: z.object({ oldRole: z.enum(Role), newRole: z.enum(Role) }),
  }),
  z.object({
    type: z.literal(NotificationEventType.USER_BANNED),
    ...userEventFields,
    // Ban reasons are moderator-only, so the event does not carry one.
    params: z.object({ expiresAt: z.iso.datetime().nullable() }),
  }),
  z.object({
    type: z.literal(NotificationEventType.USER_UNBANNED),
    ...userEventFields,
    params: z.object({}),
  }),
  z.object({
    type: z.literal(NotificationEventType.GAME_SUBMISSION_REVIEWED),
    actorId: actorIdSchema,
    subjectType: z.literal(NotificationSubjectType.GAME),
    subjectId: z.string(),
    params: z.object({ status: z.enum([ApprovalStatus.APPROVED, ApprovalStatus.REJECTED]) }),
  }),
  z.object({
    type: z.literal(NotificationEventType.RELEASE_PUBLISHED),
    actorId: actorIdSchema,
    subjectType: z.literal(NotificationSubjectType.RELEASE),
    subjectId: z.string(),
    params: z.object({ versionName: z.string() }),
  }),
  z.object({
    type: z.literal(NotificationEventType.ANNOUNCEMENT),
    actorId: actorIdSchema,
    subjectType: z.null(),
    subjectId: z.null(),
    params: z.object({
      notificationType: announcementNotificationTypeSchema,
      title: z.string(),
      message: z.string(),
      actionUrl: InternalPathSchema.nullable(),
    }),
  }),
])

export type AnnouncementNotificationType = z.output<typeof announcementNotificationTypeSchema>
export type NotificationEventInput = z.input<typeof notificationEventSchema>
export type NotificationEvent = z.output<typeof notificationEventSchema>
export type NotificationEventOf<T extends NotificationEventType> = Extract<
  NotificationEvent,
  { type: T }
>
