import { type z } from 'zod'
import {
  handheldReportOrderBy,
  pcReportOrderBy,
  type ReportPosition,
  reportsAfterWhere,
} from '@/features/reports/server/report-list-order'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { gameTitleWhere } from '@/server/persistence/title-search'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { andWhere } from '@/server/utils/user-block-filters'
import { ApprovalStatus, NotificationType, type Prisma } from '@orm/client'
import {
  HANDHELD_REPORT_HISTORY_SELECT,
  LAST_HANDHELD_REPORT_SELECT,
  LAST_PC_REPORT_SELECT,
  OWN_HANDHELD_REPORT_SELECT,
  OWN_PC_REPORT_SELECT,
  PC_REPORT_HISTORY_SELECT,
  countByStatus,
  mapHandheldReport,
  mapPcReport,
  ownReportsWhere,
  rejectionReasonsByReport,
} from './persistence/history.prisma'
import type { GetReportHistorySchema } from '@/features/reports/history/shared/history.schemas'

interface OwnReportsQuery {
  authorId: string
  status?: ApprovalStatus
  sortDirection: Prisma.SortOrder
  after?: ReportPosition
  take: number
}

export class ReportHistoryRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async list(userId: string, input: z.output<typeof GetReportHistorySchema>) {
    const where = {
      ...ownReportsWhere(userId, input.status),
      ...(input.search ? { game: gameTitleWhere(input.search) } : {}),
    } satisfies Prisma.ListingWhereInput & Prisma.PcListingWhereInput
    const pagination = resolvePagination(input)

    if (input.kind === 'pc') {
      const [reports, total] = await Promise.all([
        this.prisma.pcListing.findMany({
          where,
          skip: pagination.skip,
          take: pagination.take,
          orderBy: pcReportOrderBy(),
          select: PC_REPORT_HISTORY_SELECT,
        }),
        this.prisma.pcListing.count({ where }),
      ])
      return {
        items: await this.withRejectionReasons(userId, reports.map(mapPcReport)),
        pagination: paginationResult(total, pagination),
      }
    }

    const [reports, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: handheldReportOrderBy(),
        select: HANDHELD_REPORT_HISTORY_SELECT,
      }),
      this.prisma.listing.count({ where }),
    ])
    return {
      items: await this.withRejectionReasons(userId, reports.map(mapHandheldReport)),
      pagination: paginationResult(total, pagination),
    }
  }

  async counts(userId: string) {
    const where = ownReportsWhere(userId)
    const [handheld, pc] = await Promise.all([
      this.prisma.listing.groupBy({ by: ['status'], where, _count: true }),
      this.prisma.pcListing.groupBy({ by: ['status'], where, _count: true }),
    ])
    return { handheld: countByStatus(handheld), pc: countByStatus(pc) }
  }

  async lastReports(userId: string) {
    const where = ownReportsWhere(userId)
    const [handheld, pc] = await Promise.all([
      this.prisma.listing.findFirst({
        where,
        orderBy: handheldReportOrderBy(),
        select: LAST_HANDHELD_REPORT_SELECT,
      }),
      this.prisma.pcListing.findFirst({
        where,
        orderBy: pcReportOrderBy(),
        select: LAST_PC_REPORT_SELECT,
      }),
    ])
    return { handheld, pc }
  }

  /** From the notice the author got: the notes of a report can hold remarks for staff only. */
  private async withRejectionReasons<Report extends { id: string; status: ApprovalStatus }>(
    userId: string,
    reports: Report[],
  ) {
    const rejected = reports.filter((report) => report.status === ApprovalStatus.REJECTED)
    const notices =
      rejected.length === 0
        ? []
        : await this.prisma.notification.findMany({
            where: {
              userId,
              type: NotificationType.LISTING_REJECTED,
              OR: rejected.map(({ id }) => ({ params: { path: ['report', 'id'], equals: id } })),
            },
            orderBy: { lastEventAt: 'asc' },
            select: { params: true },
          })
    const reasons = rejectionReasonsByReport(notices)
    return reports.map((report) => ({
      ...report,
      rejectionReason:
        report.status === ApprovalStatus.REJECTED ? (reasons.get(report.id) ?? null) : null,
    }))
  }

  async ownHandheldReports({ authorId, status, sortDirection, after, take }: OwnReportsQuery) {
    const where = ownReportsWhere(authorId, status)
    const [records, total] = await Promise.all([
      this.prisma.listing.findMany({
        where: andWhere<Prisma.ListingWhereInput>(
          where,
          after && reportsAfterWhere(after, sortDirection),
        ),
        orderBy: handheldReportOrderBy({ sortField: 'createdAt', sortDirection }),
        take,
        select: OWN_HANDHELD_REPORT_SELECT,
      }),
      this.prisma.listing.count({ where }),
    ])
    return { records, total }
  }

  async ownPcReports({ authorId, status, sortDirection, after, take }: OwnReportsQuery) {
    const where = ownReportsWhere(authorId, status)
    const [records, total] = await Promise.all([
      this.prisma.pcListing.findMany({
        where: andWhere<Prisma.PcListingWhereInput>(
          where,
          after && reportsAfterWhere(after, sortDirection),
        ),
        orderBy: pcReportOrderBy({ sortField: 'createdAt', sortDirection }),
        take,
        select: OWN_PC_REPORT_SELECT,
      }),
      this.prisma.pcListing.count({ where }),
    ])
    return { records, total }
  }
}
