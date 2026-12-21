import { withDeletion } from '@/features/reports/server/report-deletion.mapper'
import { type PresentableReport, presentReports } from '@/features/reports/server/report-view'
import { ReportViewerStateRepository } from '@/features/reports/server/report-viewer-state.repository'
import {
  reportDetailWhere,
  reportReviewWhere,
  type ReportViewer,
} from '@/features/reports/server/report-visibility.policy'
import { attachReviewRiskProfileForViewer } from '@/features/reports/server/review-risk.service'
import { type ReportBlockGuard } from '@/features/reports/shared/report-blocks'
import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { type SubmissionForRisk } from '@/server/services/submission-risk.service'
import { type PrismaClient } from '@orm/client'
import { ReportDetailRepository } from './report-detail.repository'

export class ReportDetailService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repository: ReportDetailRepository,
    private readonly viewerState: ReportViewerStateRepository,
    private readonly blocks: ReportBlockGuard,
  ) {}

  async handheld(id: string, viewer: ReportViewer) {
    const record = await this.repository.handheld(reportDetailWhere(id, viewer))
    return this.present('handheld', record, viewer)
  }

  async pc(id: string, viewer: ReportViewer) {
    const record = await this.repository.pc(reportDetailWhere(id, viewer))
    return this.present('pc', record, viewer)
  }

  async pcVerifications(id: string, viewer: ReportViewer) {
    const report = await this.repository.pcVerifications(reportDetailWhere(id, viewer))
    if (!report) return ResourceError.report('pc').notFound()
    await this.blocks.assertReportVisible(viewer.id, report.authorId)
    return report.developerVerifications
  }

  async handheldForReview(id: string, viewer: ReportViewer) {
    const record = await this.repository.handheldForReview(reportReviewWhere(id, viewer))
    const report = await this.present('handheld', record && withDeletion(record), viewer)
    return this.withReviewRisk(report, viewer)
  }

  async pcForReview(id: string, viewer: ReportViewer) {
    const record = await this.repository.pcForReview(reportReviewWhere(id, viewer))
    const report = await this.present('pc', record && withDeletion(record), viewer)
    return this.withReviewRisk(report, viewer)
  }

  private async present<Report extends PresentableReport>(
    reportType: ListingType,
    record: Report | null,
    viewer: ReportViewer,
  ) {
    if (!record) return ResourceError.report(reportType).notFound()
    await this.blocks.assertReportVisible(viewer.id, record.authorId)
    const [report] = await presentReports(this.viewerState, reportType, [record], viewer)
    return report
  }

  private withReviewRisk<Report extends SubmissionForRisk>(report: Report, viewer: ReportViewer) {
    return attachReviewRiskProfileForViewer({
      prisma: this.prisma,
      listing: report,
      userRole: viewer.role,
    })
  }
}

export function createReportDetailService(
  prisma: PrismaClient,
  blocks: ReportBlockGuard,
): ReportDetailService {
  return new ReportDetailService(
    prisma,
    new ReportDetailRepository(prisma),
    new ReportViewerStateRepository(prisma, new VerifiedDeveloperRepository(prisma)),
    blocks,
  )
}
