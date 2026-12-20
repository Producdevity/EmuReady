import { PAGINATION } from '@/data/constants'
import {
  attachReviewRiskProfiles,
  computeReviewRiskProfiles,
  getAutoRejectableReviewRiskItemsForCandidates,
  getAutoRejectableReviewRiskPreviewForCandidates,
  getRiskOnlyReviewPage,
} from '@/features/reports/server/review-risk.service'
import { type ListingType } from '@/schemas/common'
import { REVIEW_RISK_FILTERS, type ReviewRiskFilter } from '@/schemas/submissionRisk'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { paginate } from '@/server/utils/pagination'
import { ApprovalStatus, type PrismaClient, type Role } from '@orm/client'
import { reviewableReportScope, type ApprovalActor } from './report-approval.policy'
import { createReportApprovalService, type ReportApprovalService } from './report-approval.service'
import { type PendingFilters, ReportReviewRepository } from './report-review.repository'

export interface PendingQuery extends Omit<PendingFilters, 'emulatorIds'> {
  page: number
  limit: number
  riskFilter: ReviewRiskFilter
}

const FIRST_PENDING_PAGE: PendingQuery = {
  page: 1,
  limit: PAGINATION.DEFAULT_LIMIT,
  riskFilter: REVIEW_RISK_FILTERS.ALL,
}

interface Reviewer {
  id: string
  role: Role
  permissions: string[]
}

export class ReportReviewService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repository: ReportReviewRepository,
    private readonly approvals: ReportApprovalService,
    private readonly verifiedDevelopers: VerifiedDeveloperRepository,
  ) {}

  async pendingHandheld(input: PendingQuery | undefined, reviewer: Reviewer) {
    const query = input ?? FIRST_PENDING_PAGE
    const page = await this.pending(query, reviewer, {
      page: (filters) => this.repository.pendingHandheld(filters, query),
      byIds: (ids, filters) => this.repository.pendingHandheldByIds(ids, filters),
      candidates: (filters) => this.repository.riskCandidates('handheld', filters),
    })
    return { listings: page.items, pagination: page.pagination }
  }

  async pendingPc(input: PendingQuery | undefined, reviewer: Reviewer) {
    const query = input ?? FIRST_PENDING_PAGE
    const page = await this.pending(query, reviewer, {
      page: (filters) => this.repository.pendingPc(filters, query),
      byIds: (ids, filters) => this.repository.pendingPcByIds(ids, filters),
      candidates: (filters) => this.repository.riskCandidates('pc', filters),
    })
    return { pcListings: page.items, pagination: page.pagination }
  }

  autoRejectPreview(reportType: ListingType) {
    return getAutoRejectableReviewRiskPreviewForCandidates({
      prisma: this.prisma,
      loadCandidates: () => this.repository.riskCandidates(reportType),
    })
  }

  async autoReject(reportType: ListingType, actor: ApprovalActor) {
    const items = await getAutoRejectableReviewRiskItemsForCandidates({
      prisma: this.prisma,
      loadCandidates: () => this.repository.riskCandidates(reportType),
    })
    const label = reportType === 'handheld' ? 'handheld' : 'PC'
    if (items.length === 0) {
      return {
        success: true as const,
        rejectedCount: 0,
        skippedCount: 0,
        message: `No auto-rejectable review-risk ${label} reports found.`,
      }
    }
    const result = await this.approvals.reviewPending({
      reportIds: items.map((item) => item.id),
      reportType,
      newStatus: ApprovalStatus.REJECTED,
      actor,
      notesById: new Map(items.map((item) => [item.id, item.processedNotes])),
    })
    const message = `Automatically rejected ${result.rejectedCount} review-risk ${label} report(s).`
    return {
      success: true as const,
      rejectedCount: result.rejectedCount,
      skippedCount: result.skippedCount,
      message:
        result.skippedCount === 0
          ? message
          : `${message} ${result.skippedCount} ${label} report(s) were skipped because they were already processed.`,
    }
  }

  moderatorInfo(reportType: ListingType, id: string) {
    return this.repository.moderatorInfo(reportType, id)
  }

  private async pending<
    Item extends Parameters<typeof computeReviewRiskProfiles>[1][number] & { id: string },
    Candidate extends Parameters<typeof computeReviewRiskProfiles>[1][number],
  >(
    query: PendingQuery,
    reviewer: Reviewer,
    load: {
      page: (filters: PendingFilters) => Promise<{ records: Item[]; total: number }>
      byIds: (ids: string[], filters: PendingFilters) => Promise<Item[]>
      candidates: (filters: PendingFilters) => Promise<Candidate[]>
    },
  ) {
    const scope = await reviewableReportScope(reviewer, this.verifiedDevelopers)
    if (scope.kind === 'none') {
      return { items: [], pagination: paginate({ total: 0, page: query.page, limit: query.limit }) }
    }
    const filters: PendingFilters = {
      search: query.search,
      sortField: query.sortField,
      sortDirection: query.sortDirection,
      emulatorIds: scope.kind === 'emulators' ? scope.emulatorIds : undefined,
    }

    if (query.riskFilter === REVIEW_RISK_FILTERS.RISKY) {
      const riskPage = await getRiskOnlyReviewPage({
        prisma: this.prisma,
        page: query.page,
        limit: query.limit,
        loadCandidates: () => load.candidates(filters),
        loadItemsByIds: (ids) => load.byIds(ids, filters),
      })
      return {
        items: riskPage.items,
        pagination: paginate({ total: riskPage.total, page: query.page, limit: query.limit }),
      }
    }

    const result = await load.page(filters)
    const profiles = await computeReviewRiskProfiles(this.prisma, result.records)
    return {
      items: attachReviewRiskProfiles(result.records, profiles),
      pagination: paginate({ total: result.total, page: query.page, limit: query.limit }),
    }
  }
}

export function createReportReviewService(prisma: PrismaClient): ReportReviewService {
  return new ReportReviewService(
    prisma,
    new ReportReviewRepository(prisma),
    createReportApprovalService(prisma),
    new VerifiedDeveloperRepository(prisma),
  )
}
