import { type z } from 'zod'
import { type ReportListService } from '@/features/reports/server/report-list.service'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { emptyRatingCounts, RATING_COUNT } from '@/features/reports/shared/rating-counts'
import { mobileHandheldFilters, mobilePcFilters } from './mobile-report-filters'
import { type ReportFilterCountsRepository } from './report-filter-counts.repository'
import type {
  GetHandheldFilterCountsSchema,
  GetPcFilterCountsSchema,
} from '@/features/reports/list/shared/mobile-report-query.schemas'
import type {
  HandheldFilterCountsSchema,
  PcFilterCountsSchema,
} from '@/features/reports/list/shared/report-filter-counts.schemas'

type HandheldInput = z.output<typeof GetHandheldFilterCountsSchema>
type PcInput = z.output<typeof GetPcFilterCountsSchema>
type Ratings = Awaited<ReturnType<ReportFilterCountsRepository['ratings']>>
type GameGroups = Awaited<ReturnType<ReportFilterCountsRepository['handheldByGame']>>
type Group = Pick<GameGroups[number], 'performanceId' | '_count'>
type Counts = Record<string, number[]>

export class ReportFilterCountsService {
  constructor(
    private readonly lists: Pick<ReportListService, 'filtersFor'>,
    private readonly repository: ReportFilterCountsRepository,
  ) {}

  async handheld(
    input: HandheldInput,
    viewer: ListViewer,
  ): Promise<z.output<typeof HandheldFilterCountsSchema>> {
    const { handheld } = await this.lists.filtersFor(viewer)
    const filters = mobileHandheldFilters(input)
    const { deviceIds, socIds, ...withoutHardware } = filters
    const [ratings, games, emulators, hardware, devices, socs] = await Promise.all([
      this.repository.ratings(),
      this.repository.handheldByGame(handheld({ ...filters, systemIds: undefined })),
      this.repository.handheldByEmulator(handheld({ ...filters, emulatorIds: undefined })),
      this.repository.handheldByDevice(handheld(withoutHardware)),
      this.repository.devices(),
      deviceIds?.length ? this.repository.socs() : [],
    ])
    const count = counter(ratings)
    const socOf = new Map(devices.map(({ id, socId }) => [id, socId]))
    const selectedDevices = new Set(deviceIds)
    const selectedSocs = new Set(socIds)
    return {
      systems: await this.systemCounts(games, count),
      emulators: count(emulators, (row) => row.emulatorId),
      devices: count(hardware, (row) => row.deviceId, {
        options: devices,
        matches: (row) => {
          const soc = socOf.get(row.deviceId)
          return !!soc && selectedSocs.has(soc)
        },
      }),
      socs: count(hardware, (row) => socOf.get(row.deviceId), {
        options: socs,
        matches: (row) => selectedDevices.has(row.deviceId),
      }),
    }
  }

  async pc(input: PcInput, viewer: ListViewer): Promise<z.output<typeof PcFilterCountsSchema>> {
    const { pc } = await this.lists.filtersFor(viewer)
    const filters = mobilePcFilters(input)
    const [ratings, games, emulators, cpus, gpus, os] = await Promise.all([
      this.repository.ratings(),
      this.repository.pcByGame(pc({ ...filters, systemIds: undefined })),
      this.repository.pcByEmulator(pc({ ...filters, emulatorIds: undefined })),
      this.repository.pcByCpu(pc({ ...filters, cpuIds: undefined })),
      this.repository.pcByGpu(pc({ ...filters, gpuIds: undefined })),
      this.repository.pcByOs(pc({ ...filters, osFilter: undefined })),
    ])
    const count = counter(ratings)
    return {
      systems: await this.systemCounts(games, count),
      emulators: count(emulators, (row) => row.emulatorId),
      cpus: count(cpus, (row) => row.cpuId),
      gpus: count(gpus, (row) => row.gpuId),
      os: count(os, (row) => row.os),
    }
  }

  private async systemCounts(games: GameGroups, count: ReturnType<typeof counter>) {
    const ids = new Set(games.map((game) => game.gameId))
    const systemOf = await this.repository.systemsForGames([...ids])
    return count(games, (row) => systemOf.get(row.gameId))
  }
}

function counter(ratings: Ratings) {
  const rankOf = new Map(ratings.map(({ id, rank }) => [id, rank]))
  return function count<Row extends Group>(
    rows: Row[],
    key: (row: Row) => string | null | undefined,
    other?: { options: { id: string }[]; matches: (row: Row) => boolean },
  ): Counts {
    const result: Counts = {}
    // Device and SoC are ORed. A report matching the other selection counts once for every option.
    const shared = emptyRatingCounts()
    for (const row of rows) {
      const rank = rankOf.get(row.performanceId)
      if (rank === undefined || rank < 1 || rank > RATING_COUNT) continue
      if (other?.matches(row)) {
        shared[rank - 1] += row._count._all
        continue
      }
      const id = key(row)
      if (!id) continue
      const counts = (result[id] ??= emptyRatingCounts())
      counts[rank - 1] += row._count._all
    }
    if (other && shared.some(Boolean)) {
      for (const { id } of other.options) {
        result[id] = shared.map((value, i) => value + (result[id]?.[i] ?? 0))
      }
    }
    return result
  }
}
