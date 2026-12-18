import { z } from 'zod'
import { ApprovalStatus } from '@orm'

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
