import { type DeviceResults } from '@/features/reports/hardware-results/shared/hardware-results.schemas'
import { addRating, noRatings, totalOf } from '@/features/reports/server/rating-counts'
import { ResourceError } from '@/lib/errors'
import { deviceResultsCache } from '@/server/utils/cache/instances'
import { findByAddress, withAddresses } from '@/utils/catalog-address'
import { toDeviceCard } from './device-catalog.mapper'
import { type DeviceCatalogService } from './device-catalog.service'
import { resultsPerEmulator } from './emulator-tallies'
import { type EmulatorTally, type HardwareResultsRepository } from './hardware-results.repository'
import { type HardwareEmulator } from './persistence/hardware-results.prisma'

const SAME_CHIP_DEVICES_SHOWN = 6

type Scope = DeviceResults['own']

export class DeviceResultsService {
  constructor(
    private readonly repository: Pick<
      HardwareResultsRepository,
      'emulators' | 'countBySystemAndEmulator'
    >,
    private readonly devices: Pick<DeviceCatalogService, 'read'>,
  ) {}

  async read(requested: string, showNsfw: boolean): Promise<DeviceResults> {
    const catalog = await this.devices.read(showNsfw)
    const device = findByAddress(catalog.devices, requested)
    if (!device) return ResourceError.device.notFound()
    const { id, name, address, modelName, brand, chip } = device

    const key = [id, showNsfw].join(':')
    const cached = deviceResultsCache.get(key)
    if (cached) return cached

    const [emulators, tallies] = await Promise.all([
      this.repository.emulators(),
      this.repository.countBySystemAndEmulator(
        { deviceId: id, chipId: chip?.id },
        showNsfw,
        'handheld',
      ),
    ])
    const own = buildScope(emulators, tallies, (tally) => tally.onDevice)
    const sameChip = buildScope(emulators, tallies, (tally) => tally.onChip)
    const results: DeviceResults = {
      id,
      name,
      address,
      modelName,
      brand: { id: brand.id, name: brand.name, address: brand.address },
      chip,
      own,
      sameChip: totalOf(sameChip.ratings) > totalOf(own.ratings) ? sameChip : null,
      sameChipDevices: catalog.devices
        .filter((other) => chip && other.chip?.id === chip.id && other.id !== id)
        .slice(0, SAME_CHIP_DEVICES_SHOWN)
        .map(toDeviceCard),
    }
    deviceResultsCache.set(key, results)
    return results
  }
}

function buildScope(
  emulators: HardwareEmulator[],
  tallies: EmulatorTally[],
  countIn: (tally: EmulatorTally) => number,
): Scope {
  const emulatorById = new Map(withAddresses(emulators).map((emulator) => [emulator.id, emulator]))
  const ratings = noRatings()
  for (const tally of tallies) addRating(ratings, tally.rank, countIn(tally))

  const systemById = new Map(
    emulators.flatMap((emulator) => emulator.systems).map((system) => [system.id, system]),
  )
  const systems: Scope['systems'] = []
  const otherSystems: Scope['otherSystems'] = []
  for (const [systemId, onSystem] of Map.groupBy(tallies, (tally) => tally.systemId)) {
    const system = systemById.get(systemId)
    if (!system) continue
    const [best] = resultsPerEmulator(onSystem, countIn)
    const emulator = best && emulatorById.get(best.emulatorId)
    if (!emulator) {
      otherSystems.push({ id: system.id, name: system.name })
      continue
    }
    const ofSystem = noRatings()
    for (const tally of onSystem) addRating(ofSystem, tally.rank, countIn(tally))
    systems.push({
      id: system.id,
      name: system.name,
      ratings: ofSystem,
      best: {
        emulator: {
          id: emulator.id,
          name: emulator.name,
          address: emulator.address,
          logo: emulator.logo,
        },
        ratings: best.ratings,
      },
    })
  }

  return {
    ratings,
    systems: systems.toSorted(
      (a, b) => totalOf(b.ratings) - totalOf(a.ratings) || a.name.localeCompare(b.name, 'en'),
    ),
    otherSystems: otherSystems.toSorted((a, b) => a.name.localeCompare(b.name, 'en')),
  }
}
