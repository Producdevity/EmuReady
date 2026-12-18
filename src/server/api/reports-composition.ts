import { ApprovalTrustRepository } from '@/features/reports/approval/server/approval-trust.repository'
import { ApprovalTrustService } from '@/features/reports/approval/server/approval-trust.service'
import { createReportCommentService } from '@/features/reports/comments/server/report-comment.service'
import { createReportConfigService } from '@/features/reports/config/server/report-config.service'
import { FlaggedAuthorRepository } from '@/features/reports/flag/server/flagged-author.repository'
import { FlaggedAuthorService } from '@/features/reports/flag/server/flagged-author.service'
import {
  createReportFlagService,
  type FlagRejection,
} from '@/features/reports/flag/server/report-flag.service'
import { createReportDetailService } from '@/features/reports/list/server/report-detail.service'
import { createReportListService } from '@/features/reports/list/server/report-list.service'
import { createReportVoteService } from '@/features/reports/votes/server/report-vote.service'
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { type ListingType } from '@/schemas/common'
import { ApprovalStatus, type Prisma, type PrismaClient } from '@orm/client'

export function reportLists(prisma: PrismaClient) {
  return createReportListService(prisma, createUserBlockService(prisma))
}

export function reportDetails(prisma: PrismaClient) {
  return createReportDetailService(prisma, createUserBlockService(prisma))
}

export function reportConfigs(prisma: PrismaClient, reportType: ListingType) {
  return createReportConfigService(prisma, reportType, createUserBlockService(prisma))
}

export function reportVotes(prisma: PrismaClient, reportType: ListingType) {
  return createReportVoteService(prisma, reportType, createUserBlockService(prisma))
}

export function handheldReportComments(prisma: PrismaClient) {
  return createReportCommentService(prisma, 'handheld', createUserBlockService(prisma))
}

export function pcReportComments(prisma: PrismaClient) {
  return createReportCommentService(prisma, 'pc', createUserBlockService(prisma))
}

function reconcileRejectionTrust(tx: Prisma.TransactionClient, rejection: FlagRejection) {
  return new ApprovalTrustService(new ApprovalTrustRepository(tx)).reconcile({
    ...rejection,
    previousStatus: ApprovalStatus.APPROVED,
    newStatus: ApprovalStatus.REJECTED,
  })
}

export function reportFlags<Kind extends ListingType>(prisma: PrismaClient, reportType: Kind) {
  return createReportFlagService(prisma, reportType, reconcileRejectionTrust)
}

export function flaggedAuthors(prisma: PrismaClient) {
  return new FlaggedAuthorService(new FlaggedAuthorRepository(prisma))
}
