import {
  REPORT_DEVICE_SELECT,
  REPORT_GAME_SELECT,
} from '@/features/reports/server/persistence/report.prisma'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { Prisma } from '@orm/client'

interface GameCandidates {
  where: Prisma.ListingWhereInput
  rating: Prisma.ListingWhereInput
  minReports: number
  limit: number
}

export class WellRatedGamesRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  device(id: string) {
    return this.prisma.device.findUnique({ where: { id }, select: REPORT_DEVICE_SELECT })
  }

  chip(id: string) {
    return this.prisma.soC.findUnique({ where: { id }, select: { id: true, name: true } })
  }

  /** The games with the most reports of the rating. */
  async candidateIds(candidates: GameCandidates): Promise<string[]> {
    const groups = await this.prisma.listing.groupBy({
      by: ['gameId'],
      where: { AND: [candidates.where, candidates.rating] },
      having: { gameId: { _count: { gte: candidates.minReports } } },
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
}
