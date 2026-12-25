import { REPORT_EMULATOR_SELECT } from '@/features/reports/server/persistence/report.prisma'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { ratedReportsWhere } from './persistence/report-ratings.prisma'

export class DeviceSystemsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  countByGameAndEmulator(deviceId: string, showNsfw: boolean) {
    return this.prisma.listing.groupBy({
      by: ['gameId', 'emulatorId', 'performanceId'],
      where: ratedReportsWhere({ deviceIds: [deviceId] }, showNsfw),
      _count: { _all: true },
    })
  }

  systemsOfGames(gameIds: string[]) {
    return this.prisma.game.findMany({
      where: { id: { in: gameIds } },
      select: { id: true, system: { select: { id: true, name: true } } },
    })
  }

  emulators(ids: string[]) {
    return this.prisma.emulator.findMany({
      where: { id: { in: ids } },
      select: REPORT_EMULATOR_SELECT,
    })
  }

  goodRatingIds(worstRank: number) {
    return this.prisma.performanceScale.findMany({
      where: { rank: { lte: worstRank } },
      select: { id: true },
    })
  }
}
