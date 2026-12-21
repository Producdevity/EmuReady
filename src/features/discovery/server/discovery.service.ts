import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { DiscoveryRepository } from './discovery.repository'

export class DiscoveryService {
  constructor(private readonly repository: DiscoveryRepository) {}

  async stats() {
    const counts = await this.repository.counts()

    return {
      totalListings: counts.listings,
      totalPcListings: counts.pcListings,
      totalReports: counts.listings + counts.pcListings,
      totalGames: counts.games,
      totalDevices: counts.devices,
      totalEmulators: counts.emulators,
      totalUsers: counts.users,
    }
  }

  systems() {
    return this.repository.systems()
  }

  performanceScales() {
    return this.repository.performanceScales()
  }

  async searchSuggestions(query: string, limit: number, showNsfw: boolean) {
    const { games, devices, emulators } = await this.repository.suggestions(
      query,
      Math.ceil(limit / 3),
      showNsfw,
    )

    const suggestions = [
      ...games.map((game) => ({
        id: game.id,
        title: game.title,
        type: 'game' as const,
        subtitle: game.system.name,
      })),
      ...devices.map((device) => ({
        id: device.id,
        title: device.modelName,
        type: 'device' as const,
        subtitle: device.brand.name,
      })),
      ...emulators.map((emulator) => ({
        id: emulator.id,
        title: emulator.name,
        type: 'emulator' as const,
      })),
    ]

    return suggestions.slice(0, limit)
  }
}

export function createDiscoveryService(prisma: PrismaRepositoryClient): DiscoveryService {
  return new DiscoveryService(new DiscoveryRepository(prisma))
}
