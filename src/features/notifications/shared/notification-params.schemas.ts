import * as z from 'zod'
import { ApprovalStatus, ReportDeletionReason, ReportStatus, Role } from '@orm'
import { InternalPathSchema } from './notifications.schemas'

const reportTypeSchema = z.enum(['handheld', 'pc'])

// Stored in Notification.params: ids plus a snapshot of the display text, read from the report
// when the worker delivers the event, not when the event was recorded.
const reportSnapshotSchema = z.object({
  reportType: reportTypeSchema,
  id: z.string(),
  gameTitle: z.string(),
  // Device for Handheld Reports, CPU and GPU for PC Reports.
  hardware: z.string(),
  emulator: z.string(),
})

// What a grouped new-report notice is about: a followed game, or a device or SoC the user owns.
const newReportTargetSchema = z.object({
  kind: z.enum(['game', 'device', 'soc']),
  id: z.string(),
  name: z.string(),
})

export const notificationParamsSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('report'),
    report: reportSnapshotSchema,
    commentId: z.string().nullable(),
  }),
  z.object({
    kind: z.literal('reportRejected'),
    report: reportSnapshotSchema,
    reason: z.string().nullable(),
  }),
  z.object({
    kind: z.literal('reportDeleted'),
    report: reportSnapshotSchema,
    reason: z.enum(ReportDeletionReason),
  }),
  z.object({
    kind: z.literal('abuseReport'),
    report: reportSnapshotSchema,
    status: z.enum(ReportStatus),
  }),
  z.object({
    kind: z.literal('newReports'),
    reportType: reportTypeSchema,
    target: newReportTargetSchema,
  }),
  z.object({ kind: z.literal('abuseReports') }),
  z.object({ kind: z.literal('userFlags') }),
  z.object({
    kind: z.literal('role'),
    oldRole: z.enum(Role),
    newRole: z.enum(Role),
  }),
  z.object({
    kind: z.literal('ban'),
    expiresAt: z.iso.datetime().nullable(),
  }),
  z.object({ kind: z.literal('unban') }),
  z.object({
    kind: z.literal('gameSubmission'),
    gameId: z.string(),
    gameTitle: z.string(),
    status: z.enum([ApprovalStatus.APPROVED, ApprovalStatus.REJECTED]),
  }),
  z.object({ kind: z.literal('release'), versionName: z.string() }),
  z.object({
    kind: z.literal('announcement'),
    title: z.string(),
    message: z.string(),
    actionUrl: InternalPathSchema.nullable(),
  }),
])

export type NewReportTarget = z.output<typeof newReportTargetSchema>
export type ReportSnapshot = z.output<typeof reportSnapshotSchema>
export type NotificationParams = z.output<typeof notificationParamsSchema>
