import { z } from 'zod'
import { ApprovalStatus, ReportStatus, Role } from '@orm'

// Stored in Notification.params: ids plus a snapshot of the display text at event time.
export const reportSnapshotSchema = z.object({
  reportType: z.enum(['handheld', 'pc']),
  id: z.string(),
  gameTitle: z.string(),
  // Device for Handheld Reports, CPU and GPU for PC Reports.
  hardware: z.string(),
  emulator: z.string(),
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
    kind: z.literal('abuseReport'),
    report: reportSnapshotSchema,
    status: z.nativeEnum(ReportStatus),
  }),
  z.object({
    kind: z.literal('role'),
    oldRole: z.nativeEnum(Role),
    newRole: z.nativeEnum(Role),
  }),
  z.object({
    kind: z.literal('ban'),
    expiresAt: z.string().nullable(),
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
    actionUrl: z.string().nullable(),
  }),
])

export type ReportSnapshot = z.output<typeof reportSnapshotSchema>
export type NotificationParams = z.output<typeof notificationParamsSchema>
