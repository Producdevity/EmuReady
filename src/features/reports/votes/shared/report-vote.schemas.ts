import { z } from 'zod'

export const VoteHandheldReportSchema = z.object({ listingId: z.uuid(), value: z.boolean() })
export const VotePcReportSchema = z.object({ pcListingId: z.uuid(), value: z.boolean() })

export const ReportVoteResultSchema = z.object({ userVote: z.boolean().nullable() })
