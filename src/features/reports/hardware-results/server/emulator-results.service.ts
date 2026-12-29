import {
  type EmulatorList,
  type EmulatorResults,
  type EmulatorResultsInput,
} from '@/features/reports/hardware-results/shared/hardware-results.schemas'
import { rankByResults } from '@/features/reports/hardware-results/shared/rank-results'
import { addRating, noRatings } from '@/features/reports/server/rating-counts'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { ResourceError } from '@/lib/errors'
import { emulatorResultsCache } from '@/server/utils/cache/instances'
import { type DeviceCatalogService } from './device-catalog.service'
import { type CatalogDevice } from './device-catalog.types'
import { type EmulatorListService } from './emulator-list.service'
import { type DeviceTally, type HardwareResultsRepository } from './hardware-results.repository'

const MAX_DEVICES = 24
const MAX_ALTERNATIVE_SYSTEMS = 3
const ALTERNATIVES_SHOWN = 6

type SystemResults = EmulatorList['systems'][number]
type Alternatives = EmulatorResults['alternatives'][number]['allDevices']

export class EmulatorResultsService {
  constructor(
    private readonly repository: Pick<HardwareResultsRepository, 'countByDeviceOfEmulator'>,
    private readonly emulators: Pick<EmulatorListService, 'list'>,
    private readonly devices: Pick<DeviceCatalogService, 'read'>,
  ) {}

  async read(input: EmulatorResultsInput, showNsfw: boolean): Promise<EmulatorResults> {
    const key = [input.emulatorId, input.deviceId, showNsfw].join(':')
    const cached = emulatorResultsCache.get(key)
    if (cached) return cached

    const [list, catalog, tallies] = await Promise.all([
      this.emulators.list(input.deviceId, showNsfw),
      this.devices.read(showNsfw),
      this.repository.countByDeviceOfEmulator(input.emulatorId, showNsfw),
    ])
    const emulator = list.emulators.find((entry) => entry.id === input.emulatorId)
    if (!emulator) return ResourceError.emulator.notFound()

    const ratings = noRatings()
    const handheld: DeviceTally[] = []
    for (const tally of tallies) {
      addRating(ratings, tally.rank, tally.count)
      if (tally.deviceId) handheld.push({ ...tally, deviceId: tally.deviceId })
    }
    const devices = ratedDevices(catalog.devices, handheld)
    const ownDevice = devices.find(({ device }) => device.id === input.deviceId)
    const results: EmulatorResults = {
      ratings,
      pcReportCount: emulator._count.pcListings,
      onDevice: ownDevice ? toRatedDevice(ownDevice) : null,
      devices: rankByResults(devices).slice(0, MAX_DEVICES).map(toRatedDevice),
      chips: ratedChips(devices).slice(0, MAX_DEVICES),
      alternatives: list.systems
        .filter((system) => emulator.systemIds.includes(system.id) && system.reportCount > 0)
        .map((system) => ({
          system: { id: system.id, name: system.name },
          emulatorCount: countEmulators(list, system),
          allDevices: alternatives(list, system.allDevices.results, emulator.id),
          onDevice: alternatives(list, system.onDevice.results, emulator.id),
        }))
        .filter((system) => system.emulatorCount > 1)
        .slice(0, MAX_ALTERNATIVE_SYSTEMS),
    }
    emulatorResultsCache.set(key, results)
    return results
  }
}

interface RatedDevice {
  device: CatalogDevice
  ratings: RatingCounts
}

function ratedDevices(devices: CatalogDevice[], tallies: DeviceTally[]): RatedDevice[] {
  const talliesByDevice = Map.groupBy(tallies, (tally) => tally.deviceId)
  return devices.flatMap((device) => {
    const own = talliesByDevice.get(device.id)
    if (!own) return []
    const ratings = noRatings()
    for (const tally of own) addRating(ratings, tally.rank, tally.count)
    return [{ device, ratings }]
  })
}

function toRatedDevice({ device, ratings }: RatedDevice): EmulatorResults['devices'][number] {
  const { id, name, address, chip } = device
  return { id, name, address, chip: chip?.name ?? null, ratings }
}

function ratedChips(devices: RatedDevice[]): EmulatorResults['chips'] {
  const byChip = Map.groupBy(devices, ({ device }) => device.chip)
  return rankByResults(
    [...byChip].flatMap(([chip, onChip]) =>
      chip
        ? [
            {
              id: chip.id,
              name: chip.name,
              address: chip.address,
              ratings: sum(onChip.map(({ ratings }) => ratings)),
            },
          ]
        : [],
    ),
  )
}

function sum(all: RatingCounts[]): RatingCounts {
  const total = noRatings()
  for (const ratings of all) {
    ratings.forEach((count, index) => addRating(total, index + 1, count))
  }
  return total
}

function countEmulators(list: EmulatorList, system: SystemResults): number {
  return list.emulators.filter((emulator) => emulator.systemIds.includes(system.id)).length
}

/** The best emulators; the one of the page takes the last place when it is ranked lower. */
function alternatives(
  list: EmulatorList,
  results: SystemResults['allDevices']['results'],
  emulatorId: string,
): Alternatives {
  const byId = new Map(list.emulators.map((emulator) => [emulator.id, emulator]))
  const ranked = results.flatMap((result, index) => {
    const emulator = byId.get(result.emulatorId)
    if (!emulator) return []
    const { id, name, address, logo } = emulator
    return [{ emulator: { id, name, address, logo }, place: index + 1, ratings: result.ratings }]
  })
  const best = ranked.slice(0, ALTERNATIVES_SHOWN)
  const current = ranked.find((entry) => entry.emulator.id === emulatorId)
  if (!current || best.includes(current)) return best
  return [...best.slice(0, -1), current]
}
