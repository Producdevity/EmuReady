import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { Prisma } from '@orm/client'
import {
  APPROVED_REPORT_WHERE,
  APPROVED_STATUS_WHERE,
  DEVICE_SUGGESTION_ORDER_BY,
  DEVICE_SUGGESTION_SELECT,
  EMULATOR_SUGGESTION_ORDER_BY,
  EMULATOR_SUGGESTION_SELECT,
  GAME_SUGGESTION_ORDER_BY,
  GAME_SUGGESTION_SELECT,
  PERFORMANCE_SCALE_SELECT,
  SYSTEM_SELECT,
  deviceSuggestionWhere,
  emulatorSuggestionWhere,
  gameSuggestionWhere,
} from './persistence/discovery.prisma'

export class DiscoveryRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async counts() {
    const [listings, pcListings, games, devices, emulators, users] = await Promise.all([
      this.prisma.listing.count({ where: APPROVED_REPORT_WHERE }),
      this.prisma.pcListing.count({ where: APPROVED_REPORT_WHERE }),
      this.prisma.game.count({ where: APPROVED_STATUS_WHERE }),
      this.prisma.device.count(),
      this.prisma.emulator.count(),
      this.prisma.user.count(),
    ])
    return { listings, pcListings, games, devices, emulators, users }
  }

  systems() {
    return this.prisma.system.findMany({
      select: SYSTEM_SELECT,
      orderBy: { name: Prisma.SortOrder.asc },
    })
  }

  performanceScales() {
    return this.prisma.performanceScale.findMany({
      select: PERFORMANCE_SCALE_SELECT,
      orderBy: { rank: Prisma.SortOrder.asc },
    })
  }

  async suggestions(query: string, take: number, showNsfw: boolean) {
    const [games, devices, emulators] = await Promise.all([
      this.prisma.game.findMany({
        where: gameSuggestionWhere(query, showNsfw),
        select: GAME_SUGGESTION_SELECT,
        orderBy: GAME_SUGGESTION_ORDER_BY,
        take,
      }),
      this.prisma.device.findMany({
        where: deviceSuggestionWhere(query),
        select: DEVICE_SUGGESTION_SELECT,
        orderBy: DEVICE_SUGGESTION_ORDER_BY,
        take,
      }),
      this.prisma.emulator.findMany({
        where: emulatorSuggestionWhere(query),
        select: EMULATOR_SUGGESTION_SELECT,
        orderBy: EMULATOR_SUGGESTION_ORDER_BY,
        take,
      }),
    ])
    return { games, devices, emulators }
  }
}
