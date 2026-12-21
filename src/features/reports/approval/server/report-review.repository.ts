import { type z } from 'zod'
import { computeVoteCounts } from '@/features/reports/approval/server/moderator-info'
import { handheldReportOrderBy, pcReportOrderBy } from '@/features/reports/server/report-list-order'
import { type ListingType } from '@/schemas/common'
import { type GetAllListingsAdminSchema, type GetProcessedSchema } from '@/schemas/listing'
import { type GetAllPcListingsAdminSchema, type GetProcessedPcSchema } from '@/schemas/pcListing'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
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
  z.output<typeof GetProcessedSchema>,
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

const mode = Prisma.QueryMode.insensitive

function contains(search: string) {
  return { contains: search, mode }
}

function reviewedSearch(search: string | null | undefined, hardware: (search: string) => object[]) {
  const term = search?.trim()
  if (!term) return {}
  return {
    OR: [
      { game: { title: contains(term) } },
      { game: { system: { name: contains(term) } } },
      ...hardware(term),
      { emulator: { name: contains(term) } },
      { author: { name: contains(term) } },
      { processedNotes: contains(term) },
      { notes: contains(term) },
    ],
  }
}

function processedWhere(input: ProcessedInput, hardware: (search: string) => object[]) {
  return {
    NOT: { status: ApprovalStatus.PENDING },
    ...(input.filterStatus ? { status: input.filterStatus } : {}),
    ...reviewedSearch(input.search, hardware),
  }
}

function pendingWhere(filters: PendingFilters, hardware: (search: string) => object[]) {
  const search = filters.search?.trim()
  return {
    status: ApprovalStatus.PENDING,
    ...(filters.emulatorIds ? { emulatorId: { in: filters.emulatorIds } } : {}),
    ...(search
      ? {
          OR: [
            { game: { title: contains(search) } },
            { game: { system: { name: contains(search) } } },
            ...hardware(search),
            { emulator: { name: contains(search) } },
            { author: { name: contains(search) } },
          ],
        }
      : {}),
  }
}

function handheldHardwareSearch(search: string) {
  return [
    { device: { modelName: contains(search) } },
    { device: { brand: { name: contains(search) } } },
  ]
}

function pcHardwareSearch(search: string) {
  return [
    { cpu: { modelName: contains(search) } },
    { cpu: { brand: { name: contains(search) } } },
    { gpu: { modelName: contains(search) } },
    { gpu: { brand: { name: contains(search) } } },
  ]
}

function pendingOrder(filters: PendingFilters) {
  return {
    field: filters.sortField ?? 'createdAt',
    direction: filters.sortDirection ?? Prisma.SortOrder.asc,
  }
}

function adminListWhere(input: {
  statusFilter?: ApprovalStatus | null
  systemFilter?: string | null
  emulatorFilter?: string | null
}) {
  return {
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
    const where: Prisma.ListingWhereInput = pendingWhere(filters, handheldHardwareSearch)
    const order = pendingOrder(filters)
    const [records, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        select: handheldPendingSelect(),
        orderBy: handheldReportOrderBy(order.field, order.direction),
        ...pageQuery(resolvePagination(page)),
      }),
      this.prisma.listing.count({ where }),
    ])
    return { records, total }
  }

  async pendingPc(filters: PendingFilters, page: PageInput) {
    const where: Prisma.PcListingWhereInput = pendingWhere(filters, pcHardwareSearch)
    const order = pendingOrder(filters)
    const [records, total] = await Promise.all([
      this.prisma.pcListing.findMany({
        where,
        select: pcPendingSelect(),
        orderBy: pcReportOrderBy(order.field, order.direction),
        ...pageQuery(resolvePagination(page)),
      }),
      this.prisma.pcListing.count({ where }),
    ])
    return { records, total }
  }

  pendingHandheldByIds(ids: string[], filters: PendingFilters) {
    if (ids.length === 0) return Promise.resolve([])
    return this.prisma.listing.findMany({
      where: { AND: [{ id: { in: ids } }, pendingWhere(filters, handheldHardwareSearch)] },
      select: handheldPendingSelect(),
    })
  }

  pendingPcByIds(ids: string[], filters: PendingFilters) {
    if (ids.length === 0) return Promise.resolve([])
    return this.prisma.pcListing.findMany({
      where: { AND: [{ id: { in: ids } }, pendingWhere(filters, pcHardwareSearch)] },
      select: pcPendingSelect(),
    })
  }

  riskCandidates(reportType: ListingType, filters: PendingFilters = {}) {
    const order = pendingOrder(filters)
    return reportType === 'handheld'
      ? this.prisma.listing.findMany({
          where: pendingWhere(filters, handheldHardwareSearch),
          select: riskCandidateSelect(),
          orderBy: handheldReportOrderBy(order.field, order.direction),
        })
      : this.prisma.pcListing.findMany({
          where: pendingWhere(filters, pcHardwareSearch),
          select: riskCandidateSelect(),
          orderBy: pcReportOrderBy(order.field, order.direction),
        })
  }

  async processedHandheld(input: z.output<typeof GetProcessedSchema>) {
    const pagination = resolvePagination(input)
    const where: Prisma.ListingWhereInput = processedWhere(input, handheldHardwareSearch)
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

  async processedPc(input: z.output<typeof GetProcessedPcSchema>) {
    const pagination = resolvePagination(input)
    const where: Prisma.PcListingWhereInput = processedWhere(input, pcHardwareSearch)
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

  async adminHandheldPage(input: z.output<typeof GetAllListingsAdminSchema>) {
    const pagination = resolvePagination(input)
    const where: Prisma.ListingWhereInput = {
      ...adminListWhere(input),
      ...reviewedSearch(input.search, handheldHardwareSearch),
    }
    const [listings, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        select: HANDHELD_ADMIN_LIST_SELECT,
        orderBy: handheldReportOrderBy(input.sortField, input.sortDirection),
        ...pageQuery(pagination),
      }),
      this.prisma.listing.count({ where }),
    ])
    return { listings, pagination: paginationResult(total, pagination) }
  }

  async adminPcPage(input: z.output<typeof GetAllPcListingsAdminSchema>) {
    const pagination = resolvePagination(input)
    const where: Prisma.PcListingWhereInput = {
      ...adminListWhere(input),
      ...(input.osFilter ? { os: input.osFilter } : {}),
      ...reviewedSearch(input.search, pcHardwareSearch),
    }
    const [pcListings, total] = await Promise.all([
      this.prisma.pcListing.findMany({
        where,
        select: PC_ADMIN_LIST_SELECT,
        orderBy: pcReportOrderBy(input.sortField, input.sortDirection),
        ...pageQuery(pagination),
      }),
      this.prisma.pcListing.count({ where }),
    ])
    return { pcListings, pagination: paginationResult(total, pagination) }
  }

  adminHandheldEditForm(id: string) {
    return this.prisma.listing.findUnique({ where: { id }, select: HANDHELD_ADMIN_EDIT_SELECT })
  }

  adminPcEditForm(id: string) {
    return this.prisma.pcListing.findUnique({ where: { id }, select: PC_ADMIN_EDIT_SELECT })
  }

  async moderatorInfo(reportType: ListingType, id: string) {
    const [report, votes] =
      reportType === 'handheld'
        ? await Promise.all([
            this.prisma.listing.findUnique({ where: { id }, select: MODERATOR_INFO_SELECT }),
            this.prisma.vote.findMany({
              where: { listingId: id },
              orderBy: { createdAt: Prisma.SortOrder.desc },
              select: MODERATOR_INFO_VOTE_SELECT,
            }),
          ])
        : await Promise.all([
            this.prisma.pcListing.findUnique({ where: { id }, select: MODERATOR_INFO_SELECT }),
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
        ? this.prisma.listing.count({ where: { status } })
        : this.prisma.pcListing.count({ where: { status } })
    const [pending, approved, rejected] = await Promise.all([
      count(ApprovalStatus.PENDING),
      count(ApprovalStatus.APPROVED),
      count(ApprovalStatus.REJECTED),
    ])
    return { pending, approved, rejected, total: pending + approved + rejected }
  }
}
