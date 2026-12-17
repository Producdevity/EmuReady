import { type z } from 'zod'
import { type ListingType } from '@/schemas/common'
import { type GetAllListingsAdminSchema, type GetProcessedSchema } from '@/schemas/listing'
import { type GetAllPcListingsAdminSchema, type GetProcessedPcSchema } from '@/schemas/pcListing'
import { buildProcessedOrderBy } from '@/server/api/utils/listingHelpers'
import { buildProcessedPcListingOrderBy } from '@/server/api/utils/pcListingHelpers'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { computeVoteCounts } from '@/server/utils/moderator-info'
import { calculateOffset, paginate } from '@/server/utils/pagination'
import { handheldReportOrderBy, pcReportOrderBy } from '@/server/utils/report-list-order'
import { ApprovalStatus, Prisma } from '@orm/client'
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

function processedWhere(input: ProcessedInput, hardware: (search: string) => object[]) {
  const search = input.search?.trim()
  return {
    NOT: { status: ApprovalStatus.PENDING },
    ...(input.filterStatus ? { status: input.filterStatus } : {}),
    ...(search
      ? {
          OR: [
            { game: { title: contains(search) } },
            { game: { system: { name: contains(search) } } },
            ...hardware(search),
            { emulator: { name: contains(search) } },
            { author: { name: contains(search) } },
            { processedNotes: contains(search) },
            { notes: contains(search) },
          ],
        }
      : {}),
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

/** Oldest first unless the reviewer picks another order. */
function pendingOrder(filters: PendingFilters) {
  return { field: filters.sortField ?? 'createdAt', direction: filters.sortDirection ?? 'asc' }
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

function pageQuery(input: PageInput) {
  return { skip: (input.page - 1) * input.limit, take: input.limit }
}

/** Pending queues have always read page 0 as the first page. */
function pendingPageQuery(input: PageInput) {
  return { skip: calculateOffset({ page: input.page }, input.limit), take: input.limit }
}

/**
 * The legacy admin inputs accept a page below 1 and a limit below 1; the response still
 * describes a valid page.
 */
export function reviewPagination(total: number, input: PageInput) {
  return paginate({ total, page: Math.max(input.page, 1), limit: Math.max(input.limit, 1) })
}

export class ReportReviewRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async verifiedEmulatorIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.verifiedDeveloper.findMany({
      where: { userId },
      select: { emulatorId: true },
    })
    return rows.map((row) => row.emulatorId)
  }

  async userExists(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } })
    return user !== null
  }

  async pendingHandheld(filters: PendingFilters, page: PageInput) {
    const where: Prisma.ListingWhereInput = pendingWhere(filters, handheldHardwareSearch)
    const order = pendingOrder(filters)
    const [records, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        select: handheldPendingSelect(),
        orderBy: handheldReportOrderBy(order.field, order.direction),
        ...pendingPageQuery(page),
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
        ...pendingPageQuery(page),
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
    const where: Prisma.ListingWhereInput = processedWhere(input, handheldHardwareSearch)
    const [listings, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        select: HANDHELD_PROCESSED_SELECT,
        orderBy: buildProcessedOrderBy(input.sortField, input.sortDirection),
        ...pageQuery(input),
      }),
      this.prisma.listing.count({ where }),
    ])
    return { listings, pagination: reviewPagination(total, input) }
  }

  async processedPc(input: z.output<typeof GetProcessedPcSchema>) {
    const where: Prisma.PcListingWhereInput = processedWhere(input, pcHardwareSearch)
    const [pcListings, total] = await Promise.all([
      this.prisma.pcListing.findMany({
        where,
        select: PC_PROCESSED_SELECT,
        orderBy: buildProcessedPcListingOrderBy(input.sortField, input.sortDirection),
        ...pageQuery(input),
      }),
      this.prisma.pcListing.count({ where }),
    ])
    return { pcListings, pagination: reviewPagination(total, input) }
  }

  async adminHandheldPage(input: z.output<typeof GetAllListingsAdminSchema>) {
    const search = input.search?.trim()
    const where: Prisma.ListingWhereInput = {
      ...adminListWhere(input),
      ...(search
        ? {
            OR: [
              { game: { title: contains(search) } },
              { author: { name: contains(search) } },
              { notes: contains(search) },
            ],
          }
        : {}),
    }
    const [listings, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        select: HANDHELD_ADMIN_LIST_SELECT,
        orderBy: handheldReportOrderBy(input.sortField, input.sortDirection),
        ...pageQuery(input),
      }),
      this.prisma.listing.count({ where }),
    ])
    return { listings, pagination: reviewPagination(total, input) }
  }

  async adminPcPage(input: z.output<typeof GetAllPcListingsAdminSchema>) {
    const search = input.search?.trim()
    const where: Prisma.PcListingWhereInput = {
      ...adminListWhere(input),
      ...(input.osFilter ? { os: input.osFilter } : {}),
      ...(search
        ? {
            OR: [
              { game: { title: contains(search) } },
              { cpu: { modelName: contains(search) } },
              { gpu: { modelName: contains(search) } },
              { emulator: { name: contains(search) } },
              { author: { name: contains(search) } },
            ],
          }
        : {}),
    }
    const [pcListings, total] = await Promise.all([
      this.prisma.pcListing.findMany({
        where,
        select: PC_ADMIN_LIST_SELECT,
        orderBy: pcReportOrderBy(input.sortField, input.sortDirection),
        ...pageQuery(input),
      }),
      this.prisma.pcListing.count({ where }),
    ])
    return { pcListings, pagination: reviewPagination(total, input) }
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
              orderBy: { createdAt: 'desc' },
              select: MODERATOR_INFO_VOTE_SELECT,
            }),
          ])
        : await Promise.all([
            this.prisma.pcListing.findUnique({ where: { id }, select: MODERATOR_INFO_SELECT }),
            this.prisma.pcListingVote.findMany({
              where: { pcListingId: id },
              orderBy: { createdAt: 'desc' },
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
