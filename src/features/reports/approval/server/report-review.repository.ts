import { type z } from 'zod'
import { type GetProcessedSchema } from '@/schemas/listing'
import { type GetProcessedPcSchema } from '@/schemas/pcListing'
import { buildProcessedOrderBy } from '@/server/api/utils/listingHelpers'
import { buildProcessedPcListingOrderBy } from '@/server/api/utils/pcListingHelpers'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { paginate } from '@/server/utils/pagination'
import { ApprovalStatus, Prisma } from '@orm/client'
import {
  HANDHELD_PROCESSED_INCLUDE,
  PC_PROCESSED_INCLUDE,
} from './persistence/report-review.prisma'

type ProcessedInput = Pick<
  z.output<typeof GetProcessedSchema>,
  'page' | 'limit' | 'filterStatus' | 'search'
>

const mode = Prisma.QueryMode.insensitive

function processedWhere(input: ProcessedInput, hardware: (search: string) => object[]) {
  const search = input.search?.trim()
  return {
    NOT: { status: ApprovalStatus.PENDING },
    ...(input.filterStatus ? { status: input.filterStatus } : {}),
    ...(search
      ? {
          OR: [
            { game: { title: { contains: search, mode } } },
            { game: { system: { name: { contains: search, mode } } } },
            ...hardware(search),
            { emulator: { name: { contains: search, mode } } },
            { author: { name: { contains: search, mode } } },
            { processedNotes: { contains: search, mode } },
            { notes: { contains: search, mode } },
          ],
        }
      : {}),
  }
}

export class ReportReviewRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async processedHandheld(input: z.output<typeof GetProcessedSchema>) {
    const where: Prisma.ListingWhereInput = processedWhere(input, (search) => [
      { device: { modelName: { contains: search, mode } } },
      { device: { brand: { name: { contains: search, mode } } } },
    ])
    const [listings, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        include: HANDHELD_PROCESSED_INCLUDE,
        orderBy: buildProcessedOrderBy(input.sortField, input.sortDirection),
        skip: (input.page - 1) * input.limit,
        take: input.limit,
      }),
      this.prisma.listing.count({ where }),
    ])
    return { listings, pagination: paginate({ total, page: input.page, limit: input.limit }) }
  }

  async processedPc(input: z.output<typeof GetProcessedPcSchema>) {
    const where: Prisma.PcListingWhereInput = processedWhere(input, (search) => [
      { cpu: { modelName: { contains: search, mode } } },
      { cpu: { brand: { name: { contains: search, mode } } } },
      { gpu: { modelName: { contains: search, mode } } },
      { gpu: { brand: { name: { contains: search, mode } } } },
    ])
    const [pcListings, total] = await Promise.all([
      this.prisma.pcListing.findMany({
        where,
        include: PC_PROCESSED_INCLUDE,
        orderBy: buildProcessedPcListingOrderBy(input.sortField, input.sortDirection),
        skip: (input.page - 1) * input.limit,
        take: input.limit,
      }),
      this.prisma.pcListing.count({ where }),
    ])
    return { pcListings, pagination: paginate({ total, page: input.page, limit: input.limit }) }
  }

  async stats(reportType: 'handheld' | 'pc') {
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
