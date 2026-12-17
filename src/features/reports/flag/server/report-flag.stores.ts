import { ApprovalStatus, type Prisma } from '@orm/client'
import {
  FLAG_STATUS_SELECT,
  HANDHELD_FLAG_MODERATION_SELECT,
  HANDHELD_FLAG_SELECT,
  HANDHELD_MODERATION_FLAG_SELECT,
  type HandheldFlag,
  type HandheldModerationFlag,
  PC_FLAG_MODERATION_SELECT,
  PC_FLAG_SELECT,
  PC_MODERATION_FLAG_SELECT,
  type PcFlag,
  type PcModerationFlag,
} from './persistence/report-flag.prisma'
import {
  type FlaggedReportRejection,
  type FlagModerationRecord,
  type FlagReview,
  flagPageOrder,
  flagPageRange,
  flagPageWhere,
  type NewFlag,
  ReportFlagStore,
} from './report-flag.store'
import { type FlagPageQuery } from '../shared/report-flag.schemas'

function rejectedReportData(rejection: FlaggedReportRejection) {
  return {
    status: ApprovalStatus.REJECTED,
    processedAt: rejection.processedAt,
    processedByUserId: rejection.reviewerId,
    processedNotes: `Rejected due to report: ${rejection.reviewNotes || 'No additional notes'}`,
  }
}

function reviewData(review: FlagReview) {
  return {
    status: review.status,
    reviewNotes: review.reviewNotes,
    reviewedById: review.reviewerId,
    reviewedAt: review.reviewedAt,
  }
}

function flagData(flag: NewFlag) {
  return {
    reportedById: flag.reporterId,
    reason: flag.reason,
    description: flag.description?.trim(),
  }
}

export class HandheldFlagStore extends ReportFlagStore<HandheldFlag, HandheldModerationFlag> {
  readonly reportType = 'handheld' as const
  readonly reportIdKey = 'listingId' as const

  protected withTransaction(tx: Prisma.TransactionClient) {
    return new HandheldFlagStore(this.owner, tx)
  }

  reportAuthor(reportId: string) {
    return this.prisma.listing.findUnique({ where: { id: reportId }, select: { authorId: true } })
  }

  async hasFlagged(listingId: string, reportedById: string) {
    const flag = await this.prisma.listingReport.findUnique({
      where: { listingId_reportedById: { listingId, reportedById } },
      select: { id: true },
    })
    return flag !== null
  }

  protected insert(flag: NewFlag) {
    return this.prisma.listingReport.create({
      data: { ...flagData(flag), listingId: flag.reportId },
      select: { id: true },
    })
  }

  async findForModeration(id: string): Promise<FlagModerationRecord | null> {
    const flag = await this.prisma.listingReport.findUnique({
      where: { id },
      select: HANDHELD_FLAG_MODERATION_SELECT,
    })
    if (!flag) return null
    return {
      id: flag.id,
      reportedById: flag.reportedById,
      reason: flag.reason,
      status: flag.status,
      report: { reportType: 'handheld' as const, ...flag.listing },
    }
  }

  async rejectReport(rejection: FlaggedReportRejection) {
    await this.prisma.listing.update({
      where: { id: rejection.reportId },
      data: rejectedReportData(rejection),
      select: { id: true },
    })
  }

  protected writeReview(review: FlagReview) {
    return this.prisma.listingReport.update({
      where: { id: review.id },
      data: reviewData(review),
      select: FLAG_STATUS_SELECT,
    })
  }

  protected remove(id: string) {
    return this.prisma.listingReport.delete({ where: { id }, select: { id: true } })
  }

  async countByStatus() {
    const groups = await this.prisma.listingReport.groupBy({
      by: ['status'],
      _count: { _all: true },
    })
    return groups.map((group) => ({ status: group.status, count: group._count._all }))
  }

  async page(query: FlagPageQuery) {
    const where = this.where(query)
    const [flags, total] = await Promise.all([
      this.prisma.listingReport.findMany({
        where,
        select: HANDHELD_MODERATION_FLAG_SELECT,
        orderBy: flagPageOrder(query),
        ...flagPageRange(query),
      }),
      this.prisma.listingReport.count({ where }),
    ])
    return { flags, total }
  }

  async pageWithoutReporterEmail(query: FlagPageQuery) {
    const where = this.where(query)
    const [flags, total] = await Promise.all([
      this.prisma.listingReport.findMany({
        where,
        select: HANDHELD_FLAG_SELECT,
        orderBy: flagPageOrder(query),
        ...flagPageRange(query),
      }),
      this.prisma.listingReport.count({ where }),
    ])
    return { flags, total }
  }

  find(id: string) {
    return this.prisma.listingReport.findUnique({ where: { id }, select: HANDHELD_FLAG_SELECT })
  }

  private where(query: FlagPageQuery): Prisma.ListingReportWhereInput {
    const where = flagPageWhere(query)
    if (!where.search) return where.filters
    return {
      ...where.filters,
      OR: [{ listing: { game: { title: where.search.title } } }, ...where.search.text],
    }
  }
}

export class PcFlagStore extends ReportFlagStore<PcFlag, PcModerationFlag> {
  readonly reportType = 'pc' as const
  readonly reportIdKey = 'pcListingId' as const

  protected withTransaction(tx: Prisma.TransactionClient) {
    return new PcFlagStore(this.owner, tx)
  }

  reportAuthor(reportId: string) {
    return this.prisma.pcListing.findUnique({ where: { id: reportId }, select: { authorId: true } })
  }

  async hasFlagged(pcListingId: string, reportedById: string) {
    const flag = await this.prisma.pcListingReport.findUnique({
      where: { pcListingId_reportedById: { pcListingId, reportedById } },
      select: { id: true },
    })
    return flag !== null
  }

  protected insert(flag: NewFlag) {
    return this.prisma.pcListingReport.create({
      data: { ...flagData(flag), pcListingId: flag.reportId },
      select: { id: true },
    })
  }

  async findForModeration(id: string): Promise<FlagModerationRecord | null> {
    const flag = await this.prisma.pcListingReport.findUnique({
      where: { id },
      select: PC_FLAG_MODERATION_SELECT,
    })
    if (!flag) return null
    return {
      id: flag.id,
      reportedById: flag.reportedById,
      reason: flag.reason,
      status: flag.status,
      report: { reportType: 'pc' as const, ...flag.pcListing },
    }
  }

  async rejectReport(rejection: FlaggedReportRejection) {
    await this.prisma.pcListing.update({
      where: { id: rejection.reportId },
      data: rejectedReportData(rejection),
      select: { id: true },
    })
  }

  protected writeReview(review: FlagReview) {
    return this.prisma.pcListingReport.update({
      where: { id: review.id },
      data: reviewData(review),
      select: FLAG_STATUS_SELECT,
    })
  }

  protected remove(id: string) {
    return this.prisma.pcListingReport.delete({ where: { id }, select: { id: true } })
  }

  async countByStatus() {
    const groups = await this.prisma.pcListingReport.groupBy({
      by: ['status'],
      _count: { _all: true },
    })
    return groups.map((group) => ({ status: group.status, count: group._count._all }))
  }

  async page(query: FlagPageQuery) {
    const where = this.where(query)
    const [flags, total] = await Promise.all([
      this.prisma.pcListingReport.findMany({
        where,
        select: PC_MODERATION_FLAG_SELECT,
        orderBy: flagPageOrder(query),
        ...flagPageRange(query),
      }),
      this.prisma.pcListingReport.count({ where }),
    ])
    return { flags, total }
  }

  async pageWithoutReporterEmail(query: FlagPageQuery) {
    const where = this.where(query)
    const [flags, total] = await Promise.all([
      this.prisma.pcListingReport.findMany({
        where,
        select: PC_FLAG_SELECT,
        orderBy: flagPageOrder(query),
        ...flagPageRange(query),
      }),
      this.prisma.pcListingReport.count({ where }),
    ])
    return { flags, total }
  }

  find(id: string) {
    return this.prisma.pcListingReport.findUnique({ where: { id }, select: PC_FLAG_SELECT })
  }

  private where(query: FlagPageQuery): Prisma.PcListingReportWhereInput {
    const where = flagPageWhere(query)
    if (!where.search) return where.filters
    return {
      ...where.filters,
      OR: [{ pcListing: { game: { title: where.search.title } } }, ...where.search.text],
    }
  }
}
