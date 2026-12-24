import { type z } from 'zod'
import {
  type GameHandheldReportsPageSchema,
  type GamePcReportsPageSchema,
  type GameReportFacets,
  type GameReportSort,
  type GetGameHandheldReportsSchema,
  type GetGamePcReportsSchema,
} from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { type ReportSort } from '@/features/reports/server/report-list-order'
import {
  type HandheldListFilters,
  type PcListFilters,
  type ReportListService,
} from '@/features/reports/server/report-list.service'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { INTEGRATED_GRAPHICS_ID } from '@/features/reports/shared/pc-graphics'
import { brandedName } from '@/utils/hardware-label'
import { ApprovalStatus, Prisma, type PrismaClient } from '@orm/client'
import { type GameReportFacetsRepository } from './game-report-facets.repository'

type ReportLists = Pick<
  ReportListService,
  'handheldPage' | 'pcPage' | 'handheldCombinations' | 'pcCombinations'
>

const HANDHELD_FILTERS = { approvalStatus: ApprovalStatus.APPROVED } satisfies HandheldListFilters

const PC_FILTERS = {
  approvalStatus: ApprovalStatus.APPROVED,
  includeWindowsGames: true,
} satisfies PcListFilters

const SORTS = {
  newest: { sortField: 'createdAt', sortDirection: Prisma.SortOrder.desc },
  successRate: { sortField: 'successRate', sortDirection: Prisma.SortOrder.desc },
  performance: { sortField: 'performance.rank', sortDirection: Prisma.SortOrder.asc },
} satisfies Record<GameReportSort, ReportSort>

export type GameReportListServiceFactory = (prisma: PrismaClient) => GameReportListService

export class GameReportListService {
  constructor(
    private readonly lists: ReportLists,
    private readonly facetLabels: GameReportFacetsRepository,
  ) {}

  async handheld(
    { sort, ...input }: z.output<typeof GetGameHandheldReportsSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof GameHandheldReportsPageSchema>> {
    const { listings, pagination } = await this.lists.handheldPage(
      { ...input, ...HANDHELD_FILTERS, ...SORTS[sort] },
      viewer,
    )
    return { items: listings.map(toRow), pagination }
  }

  async pc(
    { sort, osList, gpuIds, ...input }: z.output<typeof GetGamePcReportsSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof GamePcReportsPageSchema>> {
    const { pcListings, pagination } = await this.lists.pcPage(
      {
        ...input,
        gpuIds: gpuIds.filter((id) => id !== INTEGRATED_GRAPHICS_ID),
        integratedGraphics: gpuIds.includes(INTEGRATED_GRAPHICS_ID),
        osFilter: osList,
        ...PC_FILTERS,
        ...SORTS[sort],
      },
      viewer,
    )
    return { items: pcListings.map(toRow), pagination }
  }

  async facets(gameId: string, viewer: ListViewer): Promise<GameReportFacets> {
    const [handheldGroups, pcGroups] = await Promise.all([
      this.lists.handheldCombinations({ gameId, ...HANDHELD_FILTERS }, viewer),
      this.lists.pcCombinations({ gameId, ...PC_FILTERS }, viewer),
    ])

    const handheld = {
      devices: countBy(handheldGroups, (group) => group.deviceId),
      emulators: countBy(handheldGroups, (group) => group.emulatorId),
      performance: countBy(handheldGroups, (group) => group.performanceId),
    }
    const pc = {
      cpus: countBy(pcGroups, (group) => group.cpuId),
      gpus: countBy(pcGroups, (group) => group.gpuId),
      os: countBy(pcGroups, (group) => group.os),
      emulators: countBy(pcGroups, (group) => group.emulatorId),
      performance: countBy(pcGroups, (group) => group.performanceId),
    }

    const [devices, cpus, gpus, emulators, performanceScales] = await Promise.all([
      this.facetLabels.devicesByIds([...handheld.devices.keys()]),
      this.facetLabels.cpusByIds([...pc.cpus.keys()]),
      this.facetLabels.gpusByIds([...pc.gpus.keys()].filter((id) => id !== null)),
      this.facetLabels.emulatorsByIds([
        ...new Set([...handheld.emulators.keys(), ...pc.emulators.keys()]),
      ]),
      this.facetLabels.performanceScalesByIds([
        ...new Set([...handheld.performance.keys(), ...pc.performance.keys()]),
      ]),
    ])

    return {
      handheld: {
        total: sumCounts(handheld.devices),
        devices: byCount(withCounts(devices, handheld.devices), brandedName),
        emulators: byCount(withCounts(emulators, handheld.emulators), (emulator) => emulator.name),
        performance: byRank(withCounts(performanceScales, handheld.performance)),
      },
      pc: {
        total: sumCounts(pc.cpus),
        cpus: byCount(withCounts(cpus, pc.cpus), brandedName),
        gpus: byCount(withCounts(gpus, pc.gpus), brandedName),
        integratedGraphicsCount: pc.gpus.get(null) ?? 0,
        os: [...pc.os].map(([os, count]) => ({ os, count })).sort((a, b) => b.count - a.count),
        emulators: byCount(withCounts(emulators, pc.emulators), (emulator) => emulator.name),
        performance: byRank(withCounts(performanceScales, pc.performance)),
      },
    }
  }
}

function toRow<Report extends { totalVotes: number; _count: { comments: number } }>(
  report: Report,
) {
  return { ...report, voteCount: report.totalVotes, commentCount: report._count.comments }
}

function countBy<Group extends { _count: { _all: number } }, Key>(
  groups: Group[],
  keyOf: (group: Group) => Key,
): Map<Key, number> {
  const counts = new Map<Key, number>()
  for (const group of groups) {
    const key = keyOf(group)
    counts.set(key, (counts.get(key) ?? 0) + group._count._all)
  }
  return counts
}

function sumCounts(counts: Map<unknown, number>): number {
  let total = 0
  for (const count of counts.values()) total += count
  return total
}

function withCounts<Record extends { id: Key }, Key>(
  records: Record[],
  counts: Map<Key | null, number>,
): (Record & { count: number })[] {
  return records.flatMap((record) => {
    const count = counts.get(record.id)
    return count ? [{ ...record, count }] : []
  })
}

function byCount<Facet extends { count: number }>(
  facets: Facet[],
  nameOf: (facet: Facet) => string,
): Facet[] {
  return facets.sort((a, b) => b.count - a.count || nameOf(a).localeCompare(nameOf(b)))
}

function byRank<Facet extends { rank: number }>(facets: Facet[]): Facet[] {
  return facets.sort((a, b) => a.rank - b.rank)
}
