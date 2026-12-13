import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  BRANDED_HARDWARE_SELECT,
  DEVICE_FACET_SELECT,
  EMULATOR_FACET_SELECT,
  handheldReportSelect,
  handheldReportsWhere,
  PERFORMANCE_FACET_SELECT,
  pcReportSelect,
  pcReportsWhere,
  reportOrderBy,
  type GameReportViewer,
  type HandheldFilters,
  type HandheldReportRecord,
  type PcFilters,
  type PcReportRecord,
} from './persistence/game-report-list.prisma'
import type { GameReportSort } from '../shared/game-report-list.schemas'

interface PageQuery<Filters> {
  filters: Filters
  viewer: GameReportViewer
  sort: GameReportSort
  skip: number
  take: number
}

interface Page<Record> {
  records: Record[]
  total: number
}

export class GameReportListRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async handheldPage(query: PageQuery<HandheldFilters>): Promise<Page<HandheldReportRecord>> {
    const where = handheldReportsWhere(query.filters, query.viewer)
    const [records, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        orderBy: reportOrderBy(query.sort),
        skip: query.skip,
        take: query.take,
        select: handheldReportSelect(),
      }),
      this.prisma.listing.count({ where }),
    ])
    return { records, total }
  }

  async pcPage(query: PageQuery<PcFilters>): Promise<Page<PcReportRecord>> {
    const where = pcReportsWhere(query.filters, query.viewer)
    const [records, total] = await Promise.all([
      this.prisma.pcListing.findMany({
        where,
        orderBy: reportOrderBy(query.sort),
        skip: query.skip,
        take: query.take,
        select: pcReportSelect(),
      }),
      this.prisma.pcListing.count({ where }),
    ])
    return { records, total }
  }

  // One row per distinct combination; the facets are summed from these counts.
  handheldFacetGroups(gameId: string, viewer: GameReportViewer) {
    return this.prisma.listing.groupBy({
      by: ['deviceId', 'emulatorId', 'performanceId'],
      where: handheldReportsWhere(
        { gameId, deviceIds: [], emulatorIds: [], performanceIds: [] },
        viewer,
      ),
      _count: { _all: true },
    })
  }

  pcFacetGroups(gameId: string, viewer: GameReportViewer) {
    return this.prisma.pcListing.groupBy({
      by: ['cpuId', 'gpuId', 'os', 'emulatorId', 'performanceId'],
      where: pcReportsWhere(
        { gameId, cpuIds: [], gpuIds: [], osList: [], emulatorIds: [], performanceIds: [] },
        viewer,
      ),
      _count: { _all: true },
    })
  }

  devicesByIds(ids: string[]) {
    return this.prisma.device.findMany({ where: { id: { in: ids } }, select: DEVICE_FACET_SELECT })
  }

  cpusByIds(ids: string[]) {
    return this.prisma.cpu.findMany({ where: { id: { in: ids } }, select: BRANDED_HARDWARE_SELECT })
  }

  gpusByIds(ids: string[]) {
    return this.prisma.gpu.findMany({ where: { id: { in: ids } }, select: BRANDED_HARDWARE_SELECT })
  }

  emulatorsByIds(ids: string[]) {
    return this.prisma.emulator.findMany({
      where: { id: { in: ids } },
      select: EMULATOR_FACET_SELECT,
    })
  }

  performanceScalesByIds(ids: number[]) {
    return this.prisma.performanceScale.findMany({
      where: { id: { in: ids } },
      select: PERFORMANCE_FACET_SELECT,
    })
  }

  async verifiedDeveloperPairs(
    pairs: { userId: string; emulatorId: string }[],
  ): Promise<{ userId: string; emulatorId: string }[]> {
    if (pairs.length === 0) return []
    return this.prisma.verifiedDeveloper.findMany({
      where: { OR: pairs },
      select: { userId: true, emulatorId: true },
    })
  }
}
