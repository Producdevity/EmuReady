import { type RouterOutput } from '@/types/trpc'
import { nameToAddress } from '@/utils/catalog-address'

export type EmulatorList = RouterOutput['hardwareResults']['emulators']
export type ListedEmulator = EmulatorList['emulators'][number]
type System = EmulatorList['systems'][number]
type Ranking = System['allDevices']

export interface RankedEmulator {
  emulator: ListedEmulator
  ratings: Ranking['results'][number]['ratings']
}

export interface SystemRanking {
  system: Pick<System, 'id' | 'name'>
  /** The part of the page address that leads to the system. */
  anchor: string
  /** The best results first. */
  ranked: RankedEmulator[]
  /** Emulators for the system that nobody reported, on this device if one is chosen. */
  unrated: ListedEmulator[]
  bestGames: Ranking['bestGames']
  isFromAllDevices: boolean
}

export function systemAnchor(systemName: string): string {
  return nameToAddress(systemName)
}

/** The emulators of every system. A system without reports on the device shows all devices. */
export function rankPerSystem(list: EmulatorList, hasDevice: boolean): SystemRanking[] {
  const byId = new Map(list.emulators.map((emulator) => [emulator.id, emulator]))

  return list.systems.map((system) => {
    const isFromDevice = hasDevice && system.onDevice.results.length > 0
    const { results, bestGames } = isFromDevice ? system.onDevice : system.allDevices
    const ranked = results.flatMap(({ emulatorId, ratings }) => {
      const emulator = byId.get(emulatorId)
      return emulator ? [{ emulator, ratings }] : []
    })
    const ratedIds = new Set(ranked.map(({ emulator }) => emulator.id))
    return {
      system: { id: system.id, name: system.name },
      anchor: systemAnchor(system.name),
      ranked,
      unrated: list.emulators.filter(
        (emulator) => emulator.systemIds.includes(system.id) && !ratedIds.has(emulator.id),
      ),
      bestGames,
      isFromAllDevices: !isFromDevice,
    }
  })
}

export function countEmulators(ranking: SystemRanking): number {
  return ranking.ranked.length + ranking.unrated.length
}
