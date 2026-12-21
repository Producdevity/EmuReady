import { type z } from 'zod'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { ApprovalStatus } from '@orm/client'
import { PcReportsRepository } from './pc-reports.repository'
import { mapMobilePcReport } from './persistence/pc-reports.prisma'
import { visibleBannedAuthorIds } from './report-view'
import { ReportViewerStateRepository } from './report-viewer-state.repository'
import type {
  GetMobilePcReportsSchema,
  MobilePcReportsPageSchema,
} from '../shared/pc-reports.schemas'

export class PcReportsService {
  constructor(
    private readonly repository: PcReportsRepository,
    private readonly userBlocks: UserBlockRepository,
    private readonly viewerState: ReportViewerStateRepository,
  ) {}

  async page(
    input: z.output<typeof GetMobilePcReportsSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof MobilePcReportsPageSchema>> {
    const pagination = resolvePagination(input)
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
      viewer,
      hiddenUserIds,
      skip: pagination.skip,
      take: pagination.take,
    })

    const [records, bannedAuthorIds] = await Promise.all([
      this.viewerState.annotate('pc', result.records, viewer.id),
      visibleBannedAuthorIds(this.viewerState, viewer, result.records),
    ])
    return {
      listings: records.map((record) => mapMobilePcReport(record, bannedAuthorIds)),
      pagination: paginationResult(result.total, pagination),
    }
  }
}

export function createPcReportsService(prisma: PrismaRepositoryClient): PcReportsService {
  return new PcReportsService(
    new PcReportsRepository(prisma),
    new UserBlockRepository(prisma),
    new ReportViewerStateRepository(prisma, new VerifiedDeveloperRepository(prisma)),
  )
}
