import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { DiscoveryRepository } from './discovery.repository'

interface CatalogCounts {
  listings: number
  pcListings: number
  games: number
  devices: number
  emulators: number
}

interface Catalog {
  catalogCounts: (showNsfw?: boolean) => Promise<CatalogCounts>
}

export class DiscoveryService {
  constructor(
    private readonly repository: DiscoveryRepository,
    private readonly catalog: Catalog,
  ) {}

  async stats(showNsfw?: boolean) {
    const [counts, users] = await Promise.all([
      this.catalog.catalogCounts(showNsfw),
      this.repository.userCount(),
    ])

    return {
      totalListings: counts.listings,
      totalPcListings: counts.pcListings,
      totalReports: counts.listings + counts.pcListings,
      totalGames: counts.games,
      totalDevices: counts.devices,
      totalEmulators: counts.emulators,
      totalUsers: users,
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

export function createDiscoveryService(
  prisma: PrismaRepositoryClient,
  catalog: Catalog,
): DiscoveryService {
  return new DiscoveryService(new DiscoveryRepository(prisma), catalog)
}
