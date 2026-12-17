import { ResourceError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { TRUST_ACTIONS } from '@/lib/trust/config'
import { type ListingType } from '@/schemas/common'
import { refreshReportCaches, type ReportCacheTarget } from '@/server/cache/report-caches'
import {
  recordAbuseReportCreated,
  recordAbuseReportResolved,
  recordReportDecision,
} from '@/server/notifications/events/report-events'
import { TrustScoreRepository } from '@/server/repositories/trust-score.repository'
import { paginate } from '@/server/utils/pagination'
import {
  ApprovalStatus,
  type Prisma,
  type PrismaClient,
  type ReportReason,
  ReportStatus,
  TrustAction,
} from '@orm/client'
import {
  type HandheldFlag,
  type HandheldModerationFlag,
  type PcFlag,
  type PcModerationFlag,
} from './persistence/report-flag.prisma'
import { type FlagModerationRecord, type ReportFlagStore } from './report-flag.store'
import { HandheldFlagStore, PcFlagStore } from './report-flag.stores'
import { type FlagPageQuery } from '../shared/report-flag.schemas'

export interface FlagRejection {
  reportType: ListingType
  reportId: string
  authorId: string | null
  actorId: string
  reason: string
}

/** Settles the author's approval trust when a confirmed flag rejects their approved report. */
export type RejectionTrustReconciler = (
  tx: Prisma.TransactionClient,
  rejection: FlagRejection,
) => Promise<void>

interface StatusChange {
  id: string
  status: ReportStatus
  reviewNotes?: string
}

const FINAL_STATUSES: ReadonlySet<ReportStatus> = new Set([
  ReportStatus.RESOLVED,
  ReportStatus.DISMISSED,
])

const DEFAULT_REJECTION_REASON = 'Rejected due to confirmed content report'

function reporterTrustAction(status: ReportStatus) {
  if (status === ReportStatus.RESOLVED) return TrustAction.REPORT_CONFIRMED
  if (status === ReportStatus.DISMISSED) return TrustAction.FALSE_REPORT
  return null
}

async function refreshRejectedReport(report: ReportCacheTarget) {
  try {
    await refreshReportCaches([report])
  } catch (error) {
    logger.error('Cache invalidation failed after rejecting a flagged report', error)
  }
}

export class ReportFlagService<Flag, ModerationFlag> {
  constructor(
    private readonly store: ReportFlagStore<Flag, ModerationFlag>,
    private readonly reconcileRejectionTrust: RejectionTrustReconciler,
  ) {}

  async create(
    input: { reportId: string; reason: ReportReason; description?: string },
    reporterId: string,
  ): Promise<{ id: string }> {
    const reportType = this.store.reportType
    const report = await this.store.reportAuthor(input.reportId)
    if (!report) return ResourceError.report(reportType).notFound()
    if (report.authorId === reporterId) {
      return ResourceError.reportFlag(reportType).cannotReportOwnListing()
    }
    if (await this.store.hasFlagged(input.reportId, reporterId)) {
      return ResourceError.reportFlag(reportType).alreadyExists()
    }

    return this.store.transaction(async (store, tx) => {
      const flag = await store.create({ ...input, reporterId })
      await recordAbuseReportCreated(tx, {
        reportType,
        reportId: input.reportId,
        abuseReportId: flag.id,
        reporterId,
      })
      return flag
    })
  }

  /**
   * Resolving a flag on an approved report rejects that report. Resolved and dismissed flags are
   * final.
   */
  async changeStatus(change: StatusChange, reviewerId: string) {
    const reportType = this.store.reportType
    const result = await this.store.moderation(async (store, tx) => {
      const flag = await store.findForModeration(change.id)
      if (!flag) return ResourceError.reportFlag(reportType).notFound()

      const statusChanged = flag.status !== change.status
      if (statusChanged && FINAL_STATUSES.has(flag.status)) {
        return ResourceError.reportFlag(reportType).cannotChangeFinalStatus()
      }

      const reviewedAt = new Date()
      const rejectsReport =
        statusChanged &&
        change.status === ReportStatus.RESOLVED &&
        flag.report.status === ApprovalStatus.APPROVED

      if (rejectsReport) {
        await this.rejectFlaggedReport(store, tx, { flag, change, reviewerId, reviewedAt })
      }
      if (statusChanged && FINAL_STATUSES.has(change.status)) {
        await this.recordFlagClosed(tx, { flag, change, reviewerId })
      }

      const updated = await store.review({
        id: change.id,
        status: change.status,
        reviewNotes: change.reviewNotes,
        reviewerId,
        reviewedAt,
      })
      return { updated, rejected: rejectsReport ? flag.report : null }
    })
    if (result.rejected) await refreshRejectedReport(result.rejected)
    return result.updated
  }

  delete(id: string): Promise<{ id: string }> {
    return this.store.delete(id)
  }

  async stats() {
    const counts = new Map(
      (await this.store.countByStatus()).map((group) => [group.status, group.count]),
    )
    const count = (status: ReportStatus) => counts.get(status) ?? 0
    const stats = {
      pending: count(ReportStatus.PENDING),
      underReview: count(ReportStatus.UNDER_REVIEW),
      resolved: count(ReportStatus.RESOLVED),
      dismissed: count(ReportStatus.DISMISSED),
    }
    return {
      total: stats.pending + stats.underReview + stats.resolved + stats.dismissed,
      ...stats,
    }
  }

  async page(query: FlagPageQuery) {
    const result = await this.store.page(query)
    return {
      reports: result.flags,
      pagination: paginate({ total: result.total, page: query.page, limit: query.limit }),
    }
  }

  async pageWithoutReporterEmail(query: FlagPageQuery) {
    const result = await this.store.pageWithoutReporterEmail(query)
    return {
      reports: result.flags,
      pagination: paginate({ total: result.total, page: query.page, limit: query.limit }),
    }
  }

  async find(id: string): Promise<Flag> {
    const flag = await this.store.find(id)
    return flag ?? ResourceError.reportFlag(this.store.reportType).notFound()
  }

  private async rejectFlaggedReport(
    store: ReportFlagStore<Flag, ModerationFlag>,
    tx: Prisma.TransactionClient,
    input: {
      flag: FlagModerationRecord
      change: StatusChange
      reviewerId: string
      reviewedAt: Date
    },
  ) {
    const reportId = input.flag.report.id
    const reason = input.change.reviewNotes ?? DEFAULT_REJECTION_REASON
    await store.rejectReport({
      reportId,
      reviewerId: input.reviewerId,
      reviewNotes: input.change.reviewNotes,
      processedAt: input.reviewedAt,
    })
    await this.reconcileRejectionTrust(tx, {
      reportType: store.reportType,
      reportId,
      authorId: input.flag.report.authorId,
      actorId: input.reviewerId,
      reason,
    })
    await recordReportDecision(tx, {
      reportType: store.reportType,
      reportId,
      actorId: input.reviewerId,
      status: ApprovalStatus.REJECTED,
      reason,
    })
  }

  /** The reporter's trust follows the verdict, and the reporter hears about it. */
  private async recordFlagClosed(
    tx: Prisma.TransactionClient,
    input: { flag: FlagModerationRecord; change: StatusChange; reviewerId: string },
  ) {
    const action = reporterTrustAction(input.change.status)
    if (action) {
      await new TrustScoreRepository(tx).appendActions(input.flag.reportedById, [
        {
          action,
          weight: TRUST_ACTIONS[action].weight,
          metadata: {
            reportId: input.flag.id,
            [this.store.reportIdKey]: input.flag.report.id,
            reviewedBy: input.reviewerId,
            reason: input.flag.reason,
            ...(input.change.reviewNotes === undefined
              ? {}
              : { reviewNotes: input.change.reviewNotes }),
          },
        },
      ])
    }
    await recordAbuseReportResolved(tx, {
      reportType: this.store.reportType,
      reportId: input.flag.report.id,
      abuseReportId: input.flag.id,
      reporterId: input.flag.reportedById,
      actorId: input.reviewerId,
      status: input.change.status,
    })
  }
}

interface FlagServices {
  handheld: ReportFlagService<HandheldFlag, HandheldModerationFlag>
  pc: ReportFlagService<PcFlag, PcModerationFlag>
}

export function createReportFlagService<Kind extends ListingType>(
  prisma: PrismaClient,
  reportType: Kind,
  reconcileRejectionTrust: RejectionTrustReconciler,
): FlagServices[Kind] {
  const services: { [Type in ListingType]: () => FlagServices[Type] } = {
    handheld: () => new ReportFlagService(new HandheldFlagStore(prisma), reconcileRejectionTrust),
    pc: () => new ReportFlagService(new PcFlagStore(prisma), reconcileRejectionTrust),
  }
  return services[reportType]()
}
