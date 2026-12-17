import { type z } from 'zod'
import { ReportViewerStateRepository } from '@/features/reports/list/server/report-viewer-state.repository'
import { ResourceError } from '@/lib/errors'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { PcListingsRepository } from '@/server/repositories/pc-listings.repository'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { paginate } from '@/server/utils/pagination'
import { isModerator } from '@/utils/permissions'
import { ApprovalStatus, type Role } from '@orm/client'
import { PcReportsRepository } from './pc-reports.repository'
import { mapMobilePcReport, mapMobilePcReportDetail } from './persistence/pc-reports.prisma'
import type {
  GetMobilePcReportsSchema,
  MobilePcReportDetailSchema,
  MobilePcReportsPageSchema,
} from '../shared/pc-reports.schemas'

export interface PcReportViewer {
  id: string | null
  role: Role | undefined
  showNsfw: boolean | undefined
}

export class PcReportsService {
  constructor(
    private readonly repository: PcReportsRepository,
    private readonly pcListings: PcListingsRepository,
    private readonly userBlocks: UserBlockRepository,
    private readonly viewerState: ReportViewerStateRepository,
  ) {}

  async page(
    input: z.output<typeof GetMobilePcReportsSchema>,
    viewer: PcReportViewer,
  ): Promise<z.output<typeof MobilePcReportsPageSchema>> {
    const hiddenUserIds = viewer.id ? await this.userBlocks.hiddenUserIds(viewer.id) : []
    const result = await this.repository.page({
      gameId: input.gameId,
      search: input.search || undefined,
      systemIds: input.systemIds,
      cpuIds: input.cpuIds,
      gpuIds: input.gpuIds,
      emulatorIds: input.emulatorIds,
      performanceIds: input.performanceIds,
      osList: input.osList,
      approvalStatus: ApprovalStatus.APPROVED,
      viewerId: viewer.id ?? undefined,
      viewerRole: viewer.role,
      showNsfw: viewer.showNsfw,
      canSeeBannedUsers: viewer.role ? isModerator(viewer.role) : false,
      hiddenUserIds,
      skip: (input.page - 1) * input.limit,
      take: input.limit,
    })

    const records = await this.viewerState.annotate('pc', result.records, viewer.id)
    return {
      listings: records.map(mapMobilePcReport),
      pagination: paginate({ total: result.total, page: input.page, limit: input.limit }),
    }
  }

  async detail(
    id: string,
    viewer: Pick<PcReportViewer, 'id' | 'role'>,
  ): Promise<z.output<typeof MobilePcReportDetailSchema>> {
    const record = await this.pcListings.getByIdWithDetails(
      id,
      viewer.role ? isModerator(viewer.role) : false,
      viewer.id ?? undefined,
    )
    if (!record) return ResourceError.pcListing.notFound()

    return mapMobilePcReportDetail(record)
  }
}

export function createPcReportsService(prisma: PrismaRepositoryClient): PcReportsService {
  return new PcReportsService(
    new PcReportsRepository(prisma),
    new PcListingsRepository(prisma),
    new UserBlockRepository(prisma),
    new ReportViewerStateRepository(prisma),
  )
}
