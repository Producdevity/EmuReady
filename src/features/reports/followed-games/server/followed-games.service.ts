import { type FollowedGamesNews } from '@/features/reports/followed-games/shared/followed-games.schemas'
import { ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import { findVerdict } from '@/features/reports/shared/find-verdict'
import { ms } from '@/utils/time'
import { type PrismaClient } from '@orm/client'
import { FollowedGamesRepository } from './followed-games.repository'

const NEW_REPORT_DAYS = 7

export class FollowedGamesService {
  constructor(
    private readonly repository: FollowedGamesRepository,
    private readonly counts: Pick<ReportCountsRepository, 'ratingScale'>,
  ) {}

  /** The followed games with the most new reports. */
  async news(userId: string, limit: number, showNsfw: boolean): Promise<FollowedGamesNews> {
    const since = new Date(Date.now() - ms.days(NEW_REPORT_DAYS))
    const [followedCount, newReports] = await Promise.all([
      this.repository.countFollowed(userId),
      this.repository.countNewReports({ userId, since, showNsfw }),
    ])

    const counts = new Map<string, number>()
    for (const { gameId, count } of newReports) {
      counts.set(gameId, (counts.get(gameId) ?? 0) + count)
    }
    const shown = [...counts].toSorted((a, b) => b[1] - a[1]).slice(0, limit)
    if (shown.length === 0) return { followedCount, games: [] }

    const gameIds = shown.map(([gameId]) => gameId)
    const [games, groups, scales] = await Promise.all([
      this.repository.games(gameIds),
      this.repository.countByRating(gameIds, showNsfw),
      this.counts.ratingScale(),
    ])
    const gameById = new Map(games.map((game) => [game.id, game]))
    const groupsByGame = Map.groupBy(groups, (group) => group.gameId)

    return {
      followedCount,
      games: shown.flatMap(([gameId, newReportCount]) => {
        const game = gameById.get(gameId)
        if (!game) return []
        const tallies = (groupsByGame.get(gameId) ?? []).map((group) => ({
          performanceId: group.performanceId,
          count: group._count._all,
        }))
        const verdict = findVerdict(tallies, scales)
        const rating = verdict && { rank: verdict.rank, label: verdict.label }
        return [{ game, newReportCount, rating }]
      }),
    }
  }
}

export function createFollowedGamesService(prisma: PrismaClient) {
  return new FollowedGamesService(
    new FollowedGamesRepository(prisma),
    new ReportCountsRepository(prisma),
  )
}
