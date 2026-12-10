import { z } from 'zod'
import { ApprovalStatus } from '@orm'

export const ReportEditAccessSchema = z.object({
  canEdit: z.boolean(),
  isOwner: z.boolean(),
  status: z.nativeEnum(ApprovalStatus),
  remainingMinutes: z.number().int().nonnegative().nullable(),
})

export const UpdatedReportSchema = z.object({ id: z.string().uuid() })

export type ReportEditAccess = z.output<typeof ReportEditAccessSchema>
