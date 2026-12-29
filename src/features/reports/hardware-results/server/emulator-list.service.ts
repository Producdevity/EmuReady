import { type EmulatorList } from '@/features/reports/hardware-results/shared/hardware-results.schemas'
import { emulatorListCache } from '@/server/utils/cache/instances'
import { withAddresses } from '@/utils/catalog-address'
import { reportCount } from '@/utils/report-count'
import { resultsPerEmulator } from './emulator-tallies'
import {
  BEST_GAMES_PER_SYSTEM,
  type EmulatorTally,
  type HardwareResultsRepository,
  type SystemGame,
} from './hardware-results.repository'
import { type HardwareEmulator } from './persistence/hardware-results.prisma'

/** With fewer other emulators the covers would stand next to an almost empty list. */
const MIN_RESULTS_FOR_GAMES = 5

type Ranking = 'allDevices' | 'onDevice'

export class EmulatorListService {
  constructor(
    private readonly repository: Pick<
      HardwareResultsRepository,
      'emulators' | 'countBySystemAndEmulator' | 'bestGames'
    >,
  ) {}

  async list(deviceId: string | undefined, showNsfw: boolean): Promise<EmulatorList> {
    const key = [deviceId, showNsfw].join(':')
    const cached = emulatorListCache.get(key)
    if (cached) return cached

    const [emulators, tallies] = await Promise.all([
      this.repository.emulators(),
      this.repository.countBySystemAndEmulator({ deviceId }, showNsfw, 'all'),
    ])
    const ranked = buildList(emulators, tallies)
    const [allDevices, onDevice] = await Promise.all([
      this.repository.bestGames(firstEmulators(ranked, 'allDevices'), undefined, showNsfw),
      this.repository.bestGames(firstEmulators(ranked, 'onDevice'), deviceId, showNsfw),
    ])
    const list = withGames(ranked, { allDevices, onDevice })
    emulatorListCache.set(key, list)
    return list
  }
}

function buildList(rows: HardwareEmulator[], tallies: EmulatorTally[]): EmulatorList {
  const talliesBySystem = Map.groupBy(tallies, (tally) => tally.systemId)
  const counts = new Map(rows.map((row) => [row.id, { listings: 0, pcListings: 0 }]))
  for (const tally of tallies) {
    const count = counts.get(tally.emulatorId)
    if (!count) continue
    count.listings += tally.count - tally.pcCount
    count.pcListings += tally.pcCount
  }
  const systems = new Map(rows.flatMap((row) => row.systems).map((system) => [system.id, system]))

  return {
    emulators: withAddresses(rows)
      .map(({ systems: supported, ...emulator }) => ({
        ...emulator,
        systemIds: supported.map((system) => system.id),
        _count: counts.get(emulator.id) ?? { listings: 0, pcListings: 0 },
      }))
      .map((row) => ({ ...row, reportCount: reportCount(row._count) }))
      .toSorted((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })),
    systems: [...systems.values()]
      .map((system) => {
        const supporting = new Set(
          rows
            .filter((row) => row.systems.some((supported) => supported.id === system.id))
            .map((row) => row.id),
        )
        const rated = (talliesBySystem.get(system.id) ?? []).filter((tally) =>
          supporting.has(tally.emulatorId),
        )
        return {
          emulatorCount: supporting.size,
          system: {
            ...system,
            reportCount: countOf(rated),
            allDevices: {
              results: resultsPerEmulator(rated, (tally) => tally.count),
              bestGames: [],
            },
            onDevice: {
              results: resultsPerEmulator(rated, (tally) => tally.onDevice),
              bestGames: [],
            },
          },
        }
      })
      .toSorted(
        (a, b) =>
          b.system.reportCount - a.system.reportCount ||
          b.emulatorCount - a.emulatorCount ||
          a.system.name.localeCompare(b.system.name, 'en'),
      )
      .map(({ system }) => system),
  }
}

function firstEmulators(list: EmulatorList, ranking: Ranking) {
  return list.systems.flatMap((system) => {
    const { results } = system[ranking]
    const [first] = results
    if (!first || results.length < MIN_RESULTS_FOR_GAMES) return []
    return [{ systemId: system.id, emulatorId: first.emulatorId }]
  })
}

function withGames(list: EmulatorList, games: Record<Ranking, SystemGame[]>): EmulatorList {
  const bySystem = {
    allDevices: Map.groupBy(games.allDevices, (game) => game.systemId),
    onDevice: Map.groupBy(games.onDevice, (game) => game.systemId),
  }
  function addGames(system: EmulatorList['systems'][number], ranking: Ranking) {
    const found = bySystem[ranking].get(system.id) ?? []
    return {
      ...system[ranking],
      bestGames: found.length < BEST_GAMES_PER_SYSTEM ? [] : found.map(toGameCover),
    }
  }
  return {
    ...list,
    systems: list.systems.map((system) => ({
      ...system,
      allDevices: addGames(system, 'allDevices'),
      onDevice: addGames(system, 'onDevice'),
    })),
  }
}

function toGameCover({ systemId: _systemId, ...game }: SystemGame) {
  return game
}

function countOf(tallies: EmulatorTally[]): number {
  return tallies.reduce((total, tally) => total + tally.count, 0)
}
