import { type z } from 'zod'
import {
  canSeeBannedAuthors,
  type ListViewer,
} from '@/features/reports/server/report-visibility.policy'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { brandedName } from '@/utils/hardware-label'
import { GameReportListRepository } from './game-report-list.repository'
import {
  mapHandheldReport,
  mapPcReport,
  type GameReportViewer,
} from './persistence/game-report-list.prisma'
import type {
  GameHandheldReportsPageSchema,
  GamePcReportsPageSchema,
  GameReportFacets,
  GetGameHandheldReportsSchema,
  GetGamePcReportsSchema,
} from '../shared/game-report-list.schemas'

interface ReportAuthorship {
  author: { id: string } | null
  emulator: { id: string }
}

export class GameReportListService {
  constructor(
    private readonly repository: GameReportListRepository,
    private readonly userBlocks: UserBlockRepository,
    private readonly verifiedDevelopers: VerifiedDeveloperRepository,
  ) {}

  async handheld(
    input: z.output<typeof GetGameHandheldReportsSchema>,
    session: ListViewer,
  ): Promise<z.output<typeof GameHandheldReportsPageSchema>> {
    const pagination = resolvePagination(input)
    const viewer = await this.viewer(session)
    const page = await this.repository.handheldPage({
      filters: input,
      viewer,
      sort: input.sort,
      skip: pagination.skip,
      take: pagination.take,
    })
    const context = await this.rowContext(page.records, viewer)
    return {
      items: page.records.map((record) => mapHandheldReport(record, context)),
      pagination: paginationResult(page.total, pagination),
    }
  }

  async pc(
    input: z.output<typeof GetGamePcReportsSchema>,
    session: ListViewer,
  ): Promise<z.output<typeof GamePcReportsPageSchema>> {
    const pagination = resolvePagination(input)
    const viewer = await this.viewer(session)
    const page = await this.repository.pcPage({
      filters: input,
      viewer,
      sort: input.sort,
      skip: pagination.skip,
      take: pagination.take,
    })
    const context = await this.rowContext(page.records, viewer)
    return {
      items: page.records.map((record) => mapPcReport(record, context)),
      pagination: paginationResult(page.total, pagination),
    }
  }

  /** What the filters can offer: only hardware, emulators and ratings that this game has reports for. */
  async facets(gameId: string, session: ListViewer): Promise<GameReportFacets> {
    const viewer = await this.viewer(session)
    const [handheldGroups, pcGroups] = await Promise.all([
      this.repository.handheldFacetGroups(gameId, viewer),
      this.repository.pcFacetGroups(gameId, viewer),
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
      this.repository.devicesByIds([...handheld.devices.keys()]),
      this.repository.cpusByIds([...pc.cpus.keys()]),
      this.repository.gpusByIds([...pc.gpus.keys()].filter((id) => id !== null)),
      this.repository.emulatorsByIds([
        ...new Set([...handheld.emulators.keys(), ...pc.emulators.keys()]),
      ]),
      this.repository.performanceScalesByIds([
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
        os: [...pc.os].map(([os, count]) => ({ os, count })).sort((a, b) => b.count - a.count),
        emulators: byCount(withCounts(emulators, pc.emulators), (emulator) => emulator.name),
        performance: byRank(withCounts(performanceScales, pc.performance)),
      },
    }
  }

  private async viewer(session: ListViewer): Promise<GameReportViewer> {
    return {
      ...session,
      hiddenUserIds: session.id ? await this.userBlocks.hiddenUserIds(session.id) : [],
    }
  }

  private async rowContext(records: ReportAuthorship[], viewer: GameReportViewer) {
    return {
      canSeeBannedAuthors: canSeeBannedAuthors(viewer),
      verifiedAuthors: await this.verifiedDevelopers.verifiedPairs(
        records.flatMap((record) =>
          record.author ? [{ userId: record.author.id, emulatorId: record.emulator.id }] : [],
        ),
      ),
    }
  }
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

export function createGameReportListService(prisma: PrismaRepositoryClient): GameReportListService {
  return new GameReportListService(
    new GameReportListRepository(prisma),
    new UserBlockRepository(prisma),
    new VerifiedDeveloperRepository(prisma),
  )
}
