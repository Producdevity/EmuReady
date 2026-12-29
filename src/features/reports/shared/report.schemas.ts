import * as z from 'zod'
import { ApprovalStatus } from '@orm'

export const ReportIdSchema = z.object({ id: z.uuid() })

export const ReportTargetSchema = z.object({ reportId: z.uuid() })

export const CreatedReportSchema = z.object({
  id: z.uuid(),
  status: z.enum(ApprovalStatus),
  authorId: z.uuid().nullable(),
  gameId: z.uuid(),
  emulatorId: z.uuid(),
})

export const DeletedReportSchema = z.object({ id: z.uuid() })
