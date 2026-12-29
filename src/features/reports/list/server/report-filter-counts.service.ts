import { type z } from 'zod'
import { noRatings, addRating } from '@/features/reports/server/rating-counts'
import { type ReportGroup } from '@/features/reports/server/report-counts.repository'
import { type ReportListService } from '@/features/reports/server/report-list.service'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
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
type Group = ReportGroup<string | null>
type Counts = Record<string, number[]>
export class ReportFilterCountsService {
  constructor(
    private readonly lists: Pick<ReportListService, 'filtersFor'>,
    private readonly repository: Pick<
      ReportFilterCountsRepository,
      'handheldBy' | 'pcBy' | 'rankByPerformanceId' | 'devices' | 'socs' | 'systemIdsByGame'
    >,
  ) {}

  async handheld(
    input: HandheldInput,
    viewer: ListViewer,
  ): Promise<z.output<typeof HandheldFilterCountsSchema>> {
    const { handheld } = await this.lists.filtersFor(viewer)
    const filters = mobileHandheldFilters(input)
    const { deviceIds, socIds, ...withoutHardware } = filters
    const [ratings, games, emulators, hardware, devices, socs] = await Promise.all([
      this.repository.rankByPerformanceId(),
      this.repository.handheldBy('gameId', handheld({ ...filters, systemIds: undefined })),
      this.repository.handheldBy('emulatorId', handheld({ ...filters, emulatorIds: undefined })),
      this.repository.handheldBy('deviceId', handheld(withoutHardware)),
      this.repository.devices(),
      deviceIds?.length ? this.repository.socs() : [],
    ])
    const count = counter(ratings)
    const socOf = new Map(devices.map(({ id, socId }) => [id, socId]))
    const selectedDevices = new Set(deviceIds)
    const selectedSocs = new Set(socIds)
    return {
      systems: await this.systemCounts(games, count),
      emulators: count(emulators),
      devices: count(hardware, (id) => id, {
        options: devices,
        matches: (row) => {
          const soc = socOf.get(row)
          return !!soc && selectedSocs.has(soc)
        },
      }),
      socs: count(hardware, (row) => socOf.get(row), {
        options: socs,
        matches: (row) => selectedDevices.has(row),
      }),
    }
  }

  async pc(input: PcInput, viewer: ListViewer): Promise<z.output<typeof PcFilterCountsSchema>> {
    const { pc } = await this.lists.filtersFor(viewer)
    const filters = mobilePcFilters(input)
    const [ratings, games, emulators, cpus, gpus, os] = await Promise.all([
      this.repository.rankByPerformanceId(),
      this.repository.pcBy('gameId', pc({ ...filters, systemIds: undefined })),
      this.repository.pcBy('emulatorId', pc({ ...filters, emulatorIds: undefined })),
      this.repository.pcBy('cpuId', pc({ ...filters, cpuIds: undefined })),
      this.repository.pcBy('gpuId', pc({ ...filters, gpuIds: undefined })),
      this.repository.pcBy('os', pc({ ...filters, osFilter: undefined })),
    ])
    const count = counter(ratings)
    return {
      systems: await this.systemCounts(games, count),
      emulators: count(emulators),
      cpus: count(cpus),
      gpus: count(gpus),
      os: count(os),
    }
  }

  private async systemCounts(games: Group[], count: ReturnType<typeof counter>) {
    const ids = new Set(games.flatMap((game) => (game.key ? [game.key] : [])))
    const systemOf = await this.repository.systemIdsByGame([...ids])
    return count(games, (id) => systemOf.get(id))
  }
}

function counter(ranks: ReadonlyMap<number, number>) {
  return function count(
    rows: Group[],
    key: (id: string) => string | null | undefined = (id) => id,
    other?: { options: { id: string }[]; matches: (id: string) => boolean },
  ): Counts {
    const result: Counts = {}
    // Device and SoC are ORed. A report matching the other selection counts once for every option.
    const shared = noRatings()
    for (const row of rows) {
      if (!row.key) continue
      const rank = ranks.get(row.performanceId)
      if (other?.matches(row.key)) {
        addRating(shared, rank, row.count)
        continue
      }
      const id = key(row.key)
      if (id) addRating((result[id] ??= noRatings()), rank, row.count)
    }
    if (other && shared.some(Boolean)) {
      for (const { id } of other.options)
        result[id] = shared.map((value, i) => value + (result[id]?.[i] ?? 0))
    }
    return result
  }
}
