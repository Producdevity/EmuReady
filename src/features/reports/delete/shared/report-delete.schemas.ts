import * as z from 'zod'
import { AuthorDeletionNoticeSchema } from '@/features/reports/shared/report-deletion.schemas'
import { ReportIdSchema } from '@/features/reports/shared/report.schemas'
import { ReportDeletionReason } from '@orm'

export const DELETION_NOTE_MAX_LENGTH = 500

export const DeleteReportSchema = ReportIdSchema.extend({
  reason: z.enum(ReportDeletionReason).default(ReportDeletionReason.OTHER),
  note: z
    .string()
    .trim()
    .max(DELETION_NOTE_MAX_LENGTH)
    .transform((note) => note || null)
    .nullable()
    .default(null),
})

export const RestoredReportSchema = z.object({ id: z.uuid() })

export const ErasedReportSchema = z.object({ id: z.uuid() })

export const DeletionNoticeOutputSchema = AuthorDeletionNoticeSchema.nullable()
