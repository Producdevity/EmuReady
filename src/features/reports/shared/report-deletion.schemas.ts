import * as z from 'zod'
import { ReportDeletionReason } from '@orm'

/** What staff see. Authors get `AuthorDeletionNoticeSchema`. */
export const ReportDeletionSchema = z.object({
  deletedAt: z.date(),
  reason: z.enum(ReportDeletionReason),
  note: z.string().nullable(),
  deletedBy: z.object({ id: z.string(), name: z.string().nullable() }).nullable(),
  erasedAt: z.date(),
})

export const AuthorDeletionNoticeSchema = ReportDeletionSchema.pick({
  deletedAt: true,
  reason: true,
})

export type ReportDeletion = z.output<typeof ReportDeletionSchema>
export type AuthorDeletionNotice = z.output<typeof AuthorDeletionNoticeSchema>
