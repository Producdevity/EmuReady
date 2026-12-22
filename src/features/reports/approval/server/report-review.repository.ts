import { type z } from 'zod'
import { computeVoteCounts } from '@/features/reports/approval/server/moderator-info'
import {
  type GetAdminHandheldReportsSchema,
  type GetAdminPcReportsSchema,
  type GetProcessedHandheldReportsSchema,
  type GetProcessedPcReportsSchema,
} from '@/features/reports/approval/shared/report-review-query.schemas'
import { withDeletion } from '@/features/reports/server/report-deletion.mapper'
import { handheldReportOrderBy, pcReportOrderBy } from '@/features/reports/server/report-list-order'
import {
  everyWordMatches,
  handheldHardwareFields,
  pcHardwareFields,
} from '@/features/reports/server/report-search'
import {
  reportReviewWhere,
  type ReportViewer,
} from '@/features/reports/server/report-visibility.policy'
import { type ListingType } from '@/schemas/common'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { NOT_DELETED, ONLY_DELETED } from '@/server/persistence/soft-delete.prisma'
import {
  paginationResult,
  resolvePagination,
  type ResolvedPagination,
} from '@/server/utils/pagination'
import { ApprovalStatus, Prisma } from '@orm/client'
import { handheldProcessedOrderBy, pcProcessedOrderBy } from './persistence/processed-order.prisma'
import {
  HANDHELD_ADMIN_EDIT_SELECT,
  HANDHELD_ADMIN_LIST_SELECT,
  HANDHELD_PROCESSED_SELECT,
  handheldPendingSelect,
  MODERATOR_INFO_SELECT,
  MODERATOR_INFO_VOTE_SELECT,
  PC_ADMIN_EDIT_SELECT,
  PC_ADMIN_LIST_SELECT,
  PC_PROCESSED_SELECT,
  pcPendingSelect,
  riskCandidateSelect,
} from './persistence/report-review.prisma'

type ProcessedInput = Pick<
  z.output<typeof GetProcessedHandheldReportsSchema>,
  'page' | 'limit' | 'filterStatus' | 'search'
>

export interface PendingFilters {
  emulatorIds?: string[]
  search?: string | null
  sortField?: string | null
  sortDirection?: Prisma.SortOrder | null
}

interface PageInput {
  page: number
  limit: number
}

type SearchFields = Parameters<typeof everyWordMatches<object>>[1]

function pendingSearch(search: string | null | undefined, hardware: SearchFields) {
  return everyWordMatches<object>(search, (filter) => [
    { game: { title: filter } },
    { game: { system: { name: filter } } },
    { emulator: { name: filter } },
    { author: { name: filter } },
    ...hardware(filter),
  ])
}

function reviewedSearch(search: string | null | undefined, hardware: SearchFields) {
  return pendingSearch(search, (filter) => [
    ...hardware(filter),
    { processedNotes: filter },
    { notes: filter },
  ])
}

function processedWhere(input: ProcessedInput, hardware: SearchFields) {
  return {
    ...NOT_DELETED,
    NOT: { status: ApprovalStatus.PENDING },
    ...(input.filterStatus ? { status: input.filterStatus } : {}),
    ...reviewedSearch(input.search, hardware),
  }
}

function pendingWhere(filters: PendingFilters, hardware: SearchFields) {
  return {
    ...NOT_DELETED,
    status: ApprovalStatus.PENDING,
    ...(filters.emulatorIds ? { emulatorId: { in: filters.emulatorIds } } : {}),
    ...pendingSearch(filters.search, hardware),
  }
}

function pendingOrder(filters: PendingFilters) {
  return {
    sortField: filters.sortField ?? 'createdAt',
    sortDirection: filters.sortDirection ?? Prisma.SortOrder.asc,
  }
}

function adminListWhere(input: {
  statusFilter?: ApprovalStatus | null
  systemFilter?: string | null
  emulatorFilter?: string | null
  deletedOnly: boolean
}) {
  return {
    ...(input.deletedOnly ? ONLY_DELETED : NOT_DELETED),
    ...(input.statusFilter ? { status: input.statusFilter } : {}),
    ...(input.systemFilter ? { game: { systemId: input.systemFilter } } : {}),
    ...(input.emulatorFilter ? { emulatorId: input.emulatorFilter } : {}),
  }
}

function pageQuery({ skip, take }: ResolvedPagination) {
  return { skip, take }
}

export class ReportReviewRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async pendingHandheld(filters: PendingFilters, page: PageInput) {
    const where: Prisma.ListingWhereInput = pendingWhere(filters, handheldHardwareFields)
    const order = pendingOrder(filters)
    const [records, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        select: handheldPendingSelect(),
        orderBy: handheldReportOrderBy(order),
        ...pageQuery(resolvePagination(page)),
      }),
      this.prisma.listing.count({ where }),
    ])
    return { records, total }
  }

  async pendingPc(filters: PendingFilters, page: PageInput) {
    const where: Prisma.PcListingWhereInput = pendingWhere(filters, pcHardwareFields)
    const order = pendingOrder(filters)
    const [records, total] = await Promise.all([
      this.prisma.pcListing.findMany({
        where,
        select: pcPendingSelect(),
        orderBy: pcReportOrderBy(order),
        ...pageQuery(resolvePagination(page)),
      }),
      this.prisma.pcListing.count({ where }),
    ])
    return { records, total }
  }

  pendingHandheldByIds(ids: string[], filters: PendingFilters) {
    if (ids.length === 0) return Promise.resolve([])
    return this.prisma.listing.findMany({
      where: { AND: [{ id: { in: ids } }, pendingWhere(filters, handheldHardwareFields)] },
      select: handheldPendingSelect(),
    })
  }

  pendingPcByIds(ids: string[], filters: PendingFilters) {
    if (ids.length === 0) return Promise.resolve([])
    return this.prisma.pcListing.findMany({
      where: { AND: [{ id: { in: ids } }, pendingWhere(filters, pcHardwareFields)] },
      select: pcPendingSelect(),
    })
  }

  riskCandidates(reportType: ListingType, filters: PendingFilters = {}) {
    const order = pendingOrder(filters)
    return reportType === 'handheld'
      ? this.prisma.listing.findMany({
          where: pendingWhere(filters, handheldHardwareFields),
          select: riskCandidateSelect(),
          orderBy: handheldReportOrderBy(order),
        })
      : this.prisma.pcListing.findMany({
          where: pendingWhere(filters, pcHardwareFields),
          select: riskCandidateSelect(),
          orderBy: pcReportOrderBy(order),
        })
  }

  async processedHandheld(input: z.output<typeof GetProcessedHandheldReportsSchema>) {
    const pagination = resolvePagination(input)
    const where: Prisma.ListingWhereInput = processedWhere(input, handheldHardwareFields)
    const [listings, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        select: HANDHELD_PROCESSED_SELECT,
        orderBy: handheldProcessedOrderBy(input),
        ...pageQuery(pagination),
      }),
      this.prisma.listing.count({ where }),
    ])
    return { listings, pagination: paginationResult(total, pagination) }
  }

  async processedPc(input: z.output<typeof GetProcessedPcReportsSchema>) {
    const pagination = resolvePagination(input)
    const where: Prisma.PcListingWhereInput = processedWhere(input, pcHardwareFields)
    const [pcListings, total] = await Promise.all([
      this.prisma.pcListing.findMany({
        where,
        select: PC_PROCESSED_SELECT,
        orderBy: pcProcessedOrderBy(input),
        ...pageQuery(pagination),
      }),
      this.prisma.pcListing.count({ where }),
    ])
    return { pcListings, pagination: paginationResult(total, pagination) }
  }

  async adminHandheldPage(input: z.output<typeof GetAdminHandheldReportsSchema>) {
    const pagination = resolvePagination(input)
    const where: Prisma.ListingWhereInput = {
      ...adminListWhere(input),
      ...reviewedSearch(input.search, handheldHardwareFields),
    }
    const [listings, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        select: HANDHELD_ADMIN_LIST_SELECT,
        orderBy: handheldReportOrderBy(input),
        ...pageQuery(pagination),
      }),
      this.prisma.listing.count({ where }),
    ])
    return { listings: listings.map(withDeletion), pagination: paginationResult(total, pagination) }
  }

  async adminPcPage(input: z.output<typeof GetAdminPcReportsSchema>) {
    const pagination = resolvePagination(input)
    const where: Prisma.PcListingWhereInput = {
      ...adminListWhere(input),
      ...(input.osFilter ? { os: input.osFilter } : {}),
      ...reviewedSearch(input.search, pcHardwareFields),
    }
    const [pcListings, total] = await Promise.all([
      this.prisma.pcListing.findMany({
        where,
        select: PC_ADMIN_LIST_SELECT,
        orderBy: pcReportOrderBy(input),
        ...pageQuery(pagination),
      }),
      this.prisma.pcListing.count({ where }),
    ])
    return {
      pcListings: pcListings.map(withDeletion),
      pagination: paginationResult(total, pagination),
    }
  }

  adminHandheldEditForm(id: string) {
    return this.prisma.listing.findUnique({
      where: { id, ...NOT_DELETED },
      select: HANDHELD_ADMIN_EDIT_SELECT,
    })
  }

  adminPcEditForm(id: string) {
    return this.prisma.pcListing.findUnique({
      where: { id, ...NOT_DELETED },
      select: PC_ADMIN_EDIT_SELECT,
    })
  }

  async moderatorInfo(reportType: ListingType, id: string, viewer: ReportViewer) {
    const where = reportReviewWhere(id, viewer)
    const [report, votes] =
      reportType === 'handheld'
        ? await Promise.all([
            this.prisma.listing.findFirst({ where, select: MODERATOR_INFO_SELECT }),
            this.prisma.vote.findMany({
              where: { listingId: id },
              orderBy: { createdAt: Prisma.SortOrder.desc },
              select: MODERATOR_INFO_VOTE_SELECT,
            }),
          ])
        : await Promise.all([
            this.prisma.pcListing.findFirst({ where, select: MODERATOR_INFO_SELECT }),
            this.prisma.pcListingVote.findMany({
              where: { pcListingId: id },
              orderBy: { createdAt: Prisma.SortOrder.desc },
              select: MODERATOR_INFO_VOTE_SELECT,
            }),
          ])
    if (!report) return null
    return {
      approval: {
        status: report.status,
        processedAt: report.processedAt,
        processedNotes: report.processedNotes,
        processedBy: report.processedByUser,
      },
      votes,
      voteCounts: computeVoteCounts(votes),
    }
  }

  async stats(reportType: ListingType) {
    const count = (status: ApprovalStatus) =>
      reportType === 'handheld'
        ? this.prisma.listing.count({ where: { status, ...NOT_DELETED } })
        : this.prisma.pcListing.count({ where: { status, ...NOT_DELETED } })
    const [pending, approved, rejected] = await Promise.all([
      count(ApprovalStatus.PENDING),
      count(ApprovalStatus.APPROVED),
      count(ApprovalStatus.REJECTED),
    ])
    return { pending, approved, rejected, total: pending + approved + rejected }
  }
}
