import * as z from 'zod'
import { ReportTargetSchema } from '@/features/reports/shared/report.schemas'

export const VoteReportSchema = ReportTargetSchema.extend({ value: z.boolean() })
export const VoteHandheldReportSchema = z.object({ listingId: z.uuid(), value: z.boolean() })
export const VotePcReportSchema = z.object({ pcListingId: z.uuid(), value: z.boolean() })

export const ReportVoteResultSchema = z.object({ userVote: z.boolean().nullable() })
