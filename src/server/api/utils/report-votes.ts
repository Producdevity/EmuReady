import { createReportVoteService } from '@/features/reports/votes/server/report-vote.service'
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { type ListingType } from '@/schemas/common'
import { type PrismaClient } from '@orm/client'

export function reportVotes(prisma: PrismaClient, reportType: ListingType) {
  return createReportVoteService(prisma, reportType, createUserBlockService(prisma))
}
