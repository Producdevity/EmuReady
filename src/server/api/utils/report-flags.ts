import { ApprovalTrustRepository } from '@/features/reports/approval/server/approval-trust.repository'
import { ApprovalTrustService } from '@/features/reports/approval/server/approval-trust.service'
import { FlaggedAuthorRepository } from '@/features/reports/flag/server/flagged-author.repository'
import { FlaggedAuthorService } from '@/features/reports/flag/server/flagged-author.service'
import {
  createReportFlagService,
  type FlagRejection,
} from '@/features/reports/flag/server/report-flag.service'
import { type ListingType } from '@/schemas/common'
import { ApprovalStatus, type Prisma, type PrismaClient } from '@orm/client'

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
