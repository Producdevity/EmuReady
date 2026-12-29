import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { ApprovalStatus, type Prisma } from '@orm/client'
import {
  FEATURED_HANDHELD_SELECT,
  FEATURED_PC_SELECT,
  HANDHELD_REPORT_CARD_SELECT,
  HANDHELD_REPORT_DETAIL_SELECT,
  HANDHELD_REPORT_SUMMARY_SELECT,
  HANDHELD_REPORT_WITH_NOTES_SELECT,
  PC_REPORT_CARD_SELECT,
  PC_REPORT_DETAIL_SELECT,
  PC_REPORT_SUMMARY_SELECT,
  PC_REPORT_WITH_NOTES_SELECT,
} from './persistence/report-list.prisma'

interface PageQuery<Where, OrderBy> {
  where: Where
  orderBy: OrderBy[]
  skip: number
  take: number
}

export type HandheldPageQuery = PageQuery<
  Prisma.ListingWhereInput,
  Prisma.ListingOrderByWithRelationInput
>
export type PcPageQuery = PageQuery<
  Prisma.PcListingWhereInput,
  Prisma.PcListingOrderByWithRelationInput
>

export class ReportListRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async handheldSummaries(query: HandheldPageQuery) {
    const [records, total] = await Promise.all([
      this.prisma.listing.findMany({ ...query, select: HANDHELD_REPORT_SUMMARY_SELECT }),
      this.prisma.listing.count({ where: query.where }),
    ])
    return { records, total }
  }

  async handheldSummariesWithNotes(query: HandheldPageQuery) {
    const [records, total] = await Promise.all([
      this.prisma.listing.findMany({ ...query, select: HANDHELD_REPORT_WITH_NOTES_SELECT }),
      this.prisma.listing.count({ where: query.where }),
    ])
    return { records, total }
  }

  async handheldDetails(query: HandheldPageQuery) {
    const [records, total] = await Promise.all([
      this.prisma.listing.findMany({ ...query, select: HANDHELD_REPORT_DETAIL_SELECT }),
      this.prisma.listing.count({ where: query.where }),
    ])
    return { records, total }
  }

  async pcSummaries(query: PcPageQuery) {
    const [records, total] = await Promise.all([
      this.prisma.pcListing.findMany({ ...query, select: PC_REPORT_SUMMARY_SELECT }),
      this.prisma.pcListing.count({ where: query.where }),
    ])
    return { records, total }
  }

  async pcSummariesWithNotes(query: PcPageQuery) {
    const [records, total] = await Promise.all([
      this.prisma.pcListing.findMany({ ...query, select: PC_REPORT_WITH_NOTES_SELECT }),
      this.prisma.pcListing.count({ where: query.where }),
    ])
    return { records, total }
  }

  async pcDetails(query: PcPageQuery) {
    const [records, total] = await Promise.all([
      this.prisma.pcListing.findMany({ ...query, select: PC_REPORT_DETAIL_SELECT }),
      this.prisma.pcListing.count({ where: query.where }),
    ])
    return { records, total }
  }

  handheldCards(query: Omit<HandheldPageQuery, 'skip'>) {
    return this.prisma.listing.findMany({ ...query, select: HANDHELD_REPORT_CARD_SELECT })
  }

  pcCards(query: Omit<PcPageQuery, 'skip'>) {
    return this.prisma.pcListing.findMany({ ...query, select: PC_REPORT_CARD_SELECT })
  }

  handheldCombinations(where: Prisma.ListingWhereInput) {
    return this.prisma.listing.groupBy({
      by: ['deviceId', 'emulatorId', 'performanceId'],
      where,
      _count: { _all: true },
    })
  }

  pcCombinations(where: Prisma.PcListingWhereInput) {
    return this.prisma.pcListing.groupBy({
      by: ['cpuId', 'gpuId', 'os', 'emulatorId', 'performanceId'],
      where,
      _count: { _all: true },
    })
  }

  bestRatedHandheld(query: Omit<HandheldPageQuery, 'skip'>) {
    return this.prisma.listing.findMany({ ...query, select: HANDHELD_REPORT_SUMMARY_SELECT })
  }

  handheldFeatured(query: Omit<HandheldPageQuery, 'skip'>) {
    return this.prisma.listing.findMany({ ...query, select: FEATURED_HANDHELD_SELECT })
  }

  pcFeatured(query: Omit<PcPageQuery, 'skip'>) {
    return this.prisma.pcListing.findMany({ ...query, select: FEATURED_PC_SELECT })
  }

  async catalogCounts() {
    const approved = { status: ApprovalStatus.APPROVED }
    const approvedReports = { ...approved, ...NOT_DELETED }
    const [listings, pcListings, games, emulators, devices] = await Promise.all([
      this.prisma.listing.count({ where: approvedReports }),
      this.prisma.pcListing.count({ where: approvedReports }),
      this.prisma.game.count({ where: approved }),
      this.prisma.emulator.count(),
      this.prisma.device.count(),
    ])
    return { listings, pcListings, games, emulators, devices }
  }
}
