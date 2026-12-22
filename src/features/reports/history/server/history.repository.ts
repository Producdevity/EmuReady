import { type z } from 'zod'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { Prisma } from '@orm'
import {
  HANDHELD_REPORT_HISTORY_SELECT,
  PC_REPORT_HISTORY_SELECT,
  mapHandheldReport,
  mapPcReport,
} from './persistence/history.prisma'
import type { GetReportHistorySchema } from '../shared/history.schemas'

export class ReportHistoryRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async list(userId: string, input: z.output<typeof GetReportHistorySchema>) {
    const where = {
      authorId: userId,
      ...NOT_DELETED,
      ...(input.status ? { status: input.status } : {}),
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
          orderBy: [{ createdAt: Prisma.SortOrder.desc }, { id: Prisma.SortOrder.desc }],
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
        orderBy: [{ createdAt: Prisma.SortOrder.desc }, { id: Prisma.SortOrder.desc }],
        select: HANDHELD_REPORT_HISTORY_SELECT,
      }),
      this.prisma.listing.count({ where }),
    ])
    return {
      items: reports.map(mapHandheldReport),
      pagination: paginationResult(total, pagination),
    }
  }
}
