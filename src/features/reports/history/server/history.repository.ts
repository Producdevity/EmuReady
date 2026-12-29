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
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { andWhere } from '@/server/utils/user-block-filters'
import { type ApprovalStatus, Prisma } from '@orm/client'
import {
  HANDHELD_REPORT_HISTORY_SELECT,
  OWN_HANDHELD_REPORT_SELECT,
  OWN_PC_REPORT_SELECT,
  PC_REPORT_HISTORY_SELECT,
  mapHandheldReport,
  mapPcReport,
  ownReportsWhere,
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
      ...(input.search
        ? { game: { title: { contains: input.search, mode: Prisma.QueryMode.insensitive } } }
        : {}),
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
      return { items: reports.map(mapPcReport), pagination: paginationResult(total, pagination) }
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
      items: reports.map(mapHandheldReport),
      pagination: paginationResult(total, pagination),
    }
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
