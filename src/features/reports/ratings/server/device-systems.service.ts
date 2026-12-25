import { type DeviceSystems } from '@/features/reports/ratings/shared/report-ratings.schemas'
import { ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import {
  findBest,
  MIN_REPORTS_TO_JUDGE,
  type RatingShare,
  WORST_GOOD_RANK,
} from '@/features/reports/shared/good-ratings'
import { deviceSystemsCache } from '@/server/utils/cache/instances'
import { type PrismaClient } from '@orm/client'
import { DeviceSystemsRepository } from './device-systems.repository'

interface SystemTally extends RatingShare {
  id: string
  name: string
  emulators: Map<string, RatingShare>
}

export class DeviceSystemsService {
  constructor(
    private readonly repository: Pick<
      DeviceSystemsRepository,
      'countByGameAndEmulator' | 'systemsOfGames' | 'emulators'
    >,
    private readonly counts: Pick<ReportCountsRepository, 'ratingScale'>,
  ) {}

  /** The systems with enough reports on the device to judge them, most reports first. */
  async list(deviceId: string, showNsfw: boolean): Promise<DeviceSystems> {
    const key = [deviceId, showNsfw].join(':')
    const cached = deviceSystemsCache.get(key)
    if (cached) return cached

    const systems = await this.read(deviceId, showNsfw)
    deviceSystemsCache.set(key, systems)
    return systems
  }

  private async read(deviceId: string, showNsfw: boolean): Promise<DeviceSystems> {
    const [groups, scales] = await Promise.all([
      this.repository.countByGameAndEmulator(deviceId, showNsfw),
      this.counts.ratingScale(),
    ])
    const games = await this.repository.systemsOfGames([
      ...new Set(groups.map((group) => group.gameId)),
    ])
    const systemByGame = new Map(games.map((game) => [game.id, game.system]))
    const goodIds = new Set(
      scales.filter((scale) => scale.rank <= WORST_GOOD_RANK).map((scale) => scale.id),
    )

    const tallies = new Map<string, SystemTally>()
    for (const group of groups) {
      const system = systemByGame.get(group.gameId)
      if (!system) continue
      const tally = tallies.get(system.id) ?? { ...system, good: 0, total: 0, emulators: new Map() }
      const emulator = tally.emulators.get(group.emulatorId) ?? { good: 0, total: 0 }
      for (const share of [tally, emulator]) {
        share.total += group._count._all
        if (goodIds.has(group.performanceId)) share.good += group._count._all
      }
      tally.emulators.set(group.emulatorId, emulator)
      tallies.set(system.id, tally)
    }

    const judged = [...tallies.values()]
      .filter((tally) => tally.total >= MIN_REPORTS_TO_JUDGE)
      .toSorted((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'en'))
      .map(({ emulators, ...system }) => ({
        ...system,
        best: findBest([...emulators].map(([id, share]) => ({ id, ...share }))),
      }))
    const emulators = await this.repository.emulators([
      ...new Set(judged.flatMap(({ best }) => (best ? [best.id] : []))),
    ])
    const emulatorById = new Map(emulators.map((emulator) => [emulator.id, emulator]))

    return judged.map(({ best, ...system }) => {
      const emulator = best && emulatorById.get(best.id)
      return { ...system, bestEmulator: emulator ? { ...emulator, ...best } : null }
    })
  }
}

export function createDeviceSystemsService(prisma: PrismaClient) {
  return new DeviceSystemsService(
    new DeviceSystemsRepository(prisma),
    new ReportCountsRepository(prisma),
  )
}
