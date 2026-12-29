import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { adultGamesWhere } from '@/server/policies/game-visibility.policy'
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
import { publicHandheldReportsWhere, publicPcReportsWhere } from './report-list-where'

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

  handheldCountsByDevice(where: Prisma.ListingWhereInput) {
    return this.prisma.listing.groupBy({
      by: ['deviceId'],
      where,
      _count: { _all: true },
    })
  }

  pcCount(where: Prisma.PcListingWhereInput) {
    return this.prisma.pcListing.count({ where })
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

  async catalogCounts(showNsfw?: boolean) {
    const publicGames = { status: ApprovalStatus.APPROVED, ...adultGamesWhere(showNsfw) }
    const [listings, pcListings, games, emulators, devices] = await Promise.all([
      this.prisma.listing.count({ where: publicHandheldReportsWhere(showNsfw) }),
      this.prisma.pcListing.count({ where: publicPcReportsWhere({ showNsfw }) }),
      this.prisma.game.count({ where: publicGames }),
      this.prisma.emulator.count(),
      this.prisma.device.count(),
    ])
    return { listings, pcListings, games, emulators, devices }
  }
}
