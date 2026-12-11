import { z } from 'zod'

export const ReportEditAccessSchema = z.discriminatedUnion('canEdit', [
  z.object({
    canEdit: z.literal(true),
    grant: z.enum(['moderator', 'pending', 'edit-window']),
    remainingMinutes: z.number().int().nonnegative().nullable(),
  }),
  z.object({
    canEdit: z.literal(false),
    refusal: z.enum(['not-owner', 'rejected', 'window-closed']),
  }),
])

export const UpdatedReportSchema = z.object({ id: z.string().uuid() })

export type ReportEditAccess = z.output<typeof ReportEditAccessSchema>
