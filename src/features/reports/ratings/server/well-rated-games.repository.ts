import {
  REPORT_DEVICE_SELECT,
  REPORT_GAME_SELECT,
} from '@/features/reports/server/persistence/report.prisma'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { Prisma } from '@orm/client'
import { GOOD_RATING_WHERE } from './persistence/report-ratings.prisma'

interface GameCandidates {
  where: Prisma.ListingWhereInput
  minGoodReports: number
  limit: number
}

export class WellRatedGamesRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  device(id: string) {
    return this.prisma.device.findUnique({ where: { id }, select: REPORT_DEVICE_SELECT })
  }

  /** The games with the most good reports. */
  async candidateIds(candidates: GameCandidates): Promise<string[]> {
    const groups = await this.prisma.listing.groupBy({
      by: ['gameId'],
      where: { AND: [candidates.where, GOOD_RATING_WHERE] },
      having: { gameId: { _count: { gte: candidates.minGoodReports } } },
      orderBy: [{ _count: { gameId: Prisma.SortOrder.desc } }, { gameId: Prisma.SortOrder.asc }],
      take: candidates.limit,
    })
    return groups.map((group) => group.gameId)
  }

  countByGameAndRating(where: Prisma.ListingWhereInput, gameIds: string[]) {
    return this.prisma.listing.groupBy({
      by: ['gameId', 'performanceId'],
      where: { AND: [where, { gameId: { in: gameIds } }] },
      _count: { _all: true },
    })
  }

  games(ids: string[]) {
    return this.prisma.game.findMany({ where: { id: { in: ids } }, select: REPORT_GAME_SELECT })
  }

  scales() {
    return this.prisma.performanceScale.findMany({ select: { id: true, rank: true, label: true } })
  }
}
