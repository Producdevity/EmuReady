import * as z from 'zod'
import { ReportTargetSchema } from '@/features/reports/shared/report.schemas'
import { ApprovalStatus } from '@orm'

export const RejectReportSchema = ReportTargetSchema.extend({ notes: z.string().nullish() })

export const OverrideReportStatusSchema = ReportTargetSchema.extend({
  newStatus: z.enum(ApprovalStatus),
  overrideNotes: z.string().nullish(),
})

export const BulkApproveReportsSchema = z.object({
  reportIds: z.array(z.uuid()).min(1, 'At least one report must be selected'),
})

export const BulkRejectReportsSchema = BulkApproveReportsSchema.extend({
  notes: z.string().nullish(),
})

export const ReportApprovalResultSchema = z.object({
  id: z.uuid(),
  status: z.enum(ApprovalStatus),
  processedAt: z.date().nullable(),
})

export const BulkApprovalResultSchema = z.object({
  success: z.boolean(),
  approvedCount: z.number().int().nonnegative(),
  rejectedCount: z.number().int().nonnegative(),
  skippedCount: z.number().int().nonnegative(),
  message: z.string(),
  hasReportedUsers: z.boolean(),
})

export const BulkRejectionResultSchema = BulkApprovalResultSchema.omit({
  approvedCount: true,
  hasReportedUsers: true,
})
