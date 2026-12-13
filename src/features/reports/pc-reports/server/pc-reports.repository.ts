import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { buildPcListingListWhere } from '@/server/repositories/pc-listings.repository'
import { Prisma, type ApprovalStatus, type PcOs, type Role } from '@orm/client'
import { MOBILE_PC_REPORT_SELECT, type MobilePcReportRecord } from './persistence/pc-reports.prisma'

export interface PcReportPageQuery {
  gameId?: string
  search?: string
  systemIds?: string[]
  cpuIds?: string[]
  gpuIds?: string[]
  emulatorIds?: string[]
  performanceIds?: number[]
  osList?: PcOs[]
  approvalStatus: ApprovalStatus
  viewerId: string | undefined
  viewerRole: Role | undefined
  showNsfw: boolean | undefined
  canSeeBannedUsers: boolean
  hiddenUserIds: readonly string[]
  skip: number
  take: number
}

export class PcReportsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async page(
    query: PcReportPageQuery,
  ): Promise<{ records: MobilePcReportRecord[]; total: number }> {
    // Same visibility rules as the website's PC report list.
    const where = buildPcListingListWhere(
      {
        gameId: query.gameId,
        searchTerm: query.search,
        systemIds: query.systemIds,
        cpuIds: query.cpuIds,
        gpuIds: query.gpuIds,
        emulatorIds: query.emulatorIds,
        performanceIds: query.performanceIds,
        osFilter: query.osList,
        approvalStatus: query.approvalStatus,
        userId: query.viewerId,
        userRole: query.viewerRole,
        showNsfw: query.showNsfw,
        canSeeBannedUsers: query.canSeeBannedUsers,
      },
      Prisma.QueryMode.insensitive,
      query.hiddenUserIds,
    )

    const [records, total] = await Promise.all([
      this.prisma.pcListing.findMany({
        where,
        orderBy: [{ createdAt: Prisma.SortOrder.desc }, { id: Prisma.SortOrder.desc }],
        skip: query.skip,
        take: query.take,
        select: MOBILE_PC_REPORT_SELECT,
      }),
      this.prisma.pcListing.count({ where }),
    ])
    return { records, total }
  }
}
