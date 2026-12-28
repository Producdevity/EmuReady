import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type Prisma } from '@orm/client'
import {
  DEVICE_SOC_SELECT,
  GAME_SYSTEM_SELECT,
  RATING_SELECT,
  SOC_ID_SELECT,
} from './persistence/report-filter-counts.prisma'

const count = { _count: { _all: true } } as const

export class ReportFilterCountsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  ratings() {
    return this.prisma.performanceScale.findMany({ select: RATING_SELECT })
  }

  async systemsForGames(gameIds: string[]) {
    const games = await this.prisma.game.findMany({
      where: { id: { in: gameIds } },
      select: GAME_SYSTEM_SELECT,
    })
    return new Map(games.map(({ id, systemId }) => [id, systemId]))
  }

  handheldByGame(where: Prisma.ListingWhereInput) {
    return this.prisma.listing.groupBy({ by: ['gameId', 'performanceId'], where, ...count })
  }

  handheldByEmulator(where: Prisma.ListingWhereInput) {
    return this.prisma.listing.groupBy({ by: ['emulatorId', 'performanceId'], where, ...count })
  }

  handheldByDevice(where: Prisma.ListingWhereInput) {
    return this.prisma.listing.groupBy({ by: ['deviceId', 'performanceId'], where, ...count })
  }

  devices() {
    return this.prisma.device.findMany({ select: DEVICE_SOC_SELECT })
  }

  socs() {
    return this.prisma.soC.findMany({ select: SOC_ID_SELECT })
  }

  pcByGame(where: Prisma.PcListingWhereInput) {
    return this.prisma.pcListing.groupBy({ by: ['gameId', 'performanceId'], where, ...count })
  }

  pcByEmulator(where: Prisma.PcListingWhereInput) {
    return this.prisma.pcListing.groupBy({ by: ['emulatorId', 'performanceId'], where, ...count })
  }

  pcByCpu(where: Prisma.PcListingWhereInput) {
    return this.prisma.pcListing.groupBy({ by: ['cpuId', 'performanceId'], where, ...count })
  }

  pcByGpu(where: Prisma.PcListingWhereInput) {
    return this.prisma.pcListing.groupBy({ by: ['gpuId', 'performanceId'], where, ...count })
  }

  pcByOs(where: Prisma.PcListingWhereInput) {
    return this.prisma.pcListing.groupBy({ by: ['os', 'performanceId'], where, ...count })
  }
}
