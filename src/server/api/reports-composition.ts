import { reportedDriverId } from '@/features/custom-fields/driver/server/reported-driver'
import { createDiscoveryService } from '@/features/discovery/server/discovery.service'
import { ApprovalTrustRepository } from '@/features/reports/approval/server/approval-trust.repository'
import { ApprovalTrustService } from '@/features/reports/approval/server/approval-trust.service'
import { createReportBrowsing } from '@/features/reports/browse/server/report-browsing'
import { createReportCommentService } from '@/features/reports/comments/server/report-comment.service'
import { createReportConfigService } from '@/features/reports/config/server/report-config.service'
import { createReportDeleteService } from '@/features/reports/delete/server/report-delete.service'
import { FlaggedAuthorRepository } from '@/features/reports/flag/server/flagged-author.repository'
import { FlaggedAuthorService } from '@/features/reports/flag/server/flagged-author.service'
import {
  createReportFlagService,
  type FlagRejection,
} from '@/features/reports/flag/server/report-flag.service'
import { GameAnswerRepository } from '@/features/reports/game-reports/server/game-answer.repository'
import { GameAnswerService } from '@/features/reports/game-reports/server/game-answer.service'
import { GameReportFacetsRepository } from '@/features/reports/game-reports/server/game-report-facets.repository'
import { GameReportFacetsService } from '@/features/reports/game-reports/server/game-report-facets.service'
import { GameReportsService } from '@/features/reports/game-reports/server/game-reports.service'
import { MobileReportListService } from '@/features/reports/list/server/mobile-report-list.service'
import { createReportDetailService } from '@/features/reports/list/server/report-detail.service'
import { ReportFilterCountsRepository } from '@/features/reports/list/server/report-filter-counts.repository'
import { ReportFilterCountsService } from '@/features/reports/list/server/report-filter-counts.service'
import { createReportMuteService } from '@/features/reports/mute/server/report-mute.service'
import { ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import { createReportListService } from '@/features/reports/server/report-list.service'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { createReportVerdictService } from '@/features/reports/verdicts/server/report-verdict.service'
import { type DriverResultsInput } from '@/features/reports/verdicts/shared/report-verdict.schemas'
import { createReportVoteService } from '@/features/reports/votes/server/report-vote.service'
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { type ListingType } from '@/schemas/common'
import { ApprovalStatus, type Prisma, type PrismaClient } from '@orm/client'

export function reportLists(prisma: PrismaClient) {
  return createReportListService(prisma, createUserBlockService(prisma))
}

export function discovery(prisma: PrismaClient) {
  return createDiscoveryService(prisma, reportLists(prisma))
}

export function reportBrowsing(prisma: PrismaClient) {
  return createReportBrowsing(prisma, reportLists(prisma))
}

export function gameReportFacets(prisma: PrismaClient) {
  return new GameReportFacetsService(reportLists(prisma), new GameReportFacetsRepository(prisma))
}

export function gameAnswers(prisma: PrismaClient) {
  return new GameAnswerService(
    new GameAnswerRepository(prisma),
    new ReportCountsRepository(prisma),
    createUserBlockService(prisma),
  )
}

export async function driverResults(
  prisma: PrismaClient,
  input: DriverResultsInput,
  viewer: ListViewer,
) {
  const hidden = await createUserBlockService(prisma).hiddenUserIds(viewer.id)
  return createReportVerdictService(prisma).driverResults(
    input,
    viewer.showNsfw === true,
    hidden,
    reportedDriverId,
  )
}

export function reportFilterCounts(prisma: PrismaClient) {
  return new ReportFilterCountsService(
    reportLists(prisma),
    new ReportFilterCountsRepository(prisma),
  )
}

export function mobileGameReports(prisma: PrismaClient) {
  return new GameReportsService(reportLists(prisma))
}

export function mobileReportLists(prisma: PrismaClient) {
  return new MobileReportListService(reportLists(prisma))
}

export function reportDetails(prisma: PrismaClient) {
  return createReportDetailService(prisma, createUserBlockService(prisma))
}

export function reportConfigs(prisma: PrismaClient, reportType: ListingType) {
  return createReportConfigService(prisma, reportType, createUserBlockService(prisma))
}

export function reportMutes(prisma: PrismaClient, reportType: ListingType) {
  return createReportMuteService(prisma, reportType, createUserBlockService(prisma))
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

export function reportComments(prisma: PrismaClient, reportType: ListingType) {
  return reportType === 'handheld' ? handheldReportComments(prisma) : pcReportComments(prisma)
}

function reconcileRejectionTrust(tx: Prisma.TransactionClient, rejection: FlagRejection) {
  return new ApprovalTrustService(new ApprovalTrustRepository(tx)).reconcile({
    ...rejection,
    previousStatus: ApprovalStatus.APPROVED,
    newStatus: ApprovalStatus.REJECTED,
  })
}

export function reportDeletion(prisma: PrismaClient) {
  return createReportDeleteService(
    prisma,
    (tx) => new ApprovalTrustService(new ApprovalTrustRepository(tx)),
  )
}

export function reportFlags<Kind extends ListingType>(prisma: PrismaClient, reportType: Kind) {
  return createReportFlagService(prisma, reportType, reconcileRejectionTrust)
}

export function flaggedAuthors(prisma: PrismaClient) {
  return new FlaggedAuthorService(new FlaggedAuthorRepository(prisma))
}
