import { REPORT_GAME_SELECT } from '@/features/reports/server/persistence/report.prisma'
import {
  handheldReportListWhere,
  pcReportListWhere,
} from '@/features/reports/server/report-list-where'
import { ANONYMOUS_VIEWER } from '@/features/reports/server/report-visibility.policy'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { ApprovalStatus } from '@orm/client'

const PUBLIC_REPORTS = { approvalStatus: ApprovalStatus.APPROVED, viewer: ANONYMOUS_VIEWER }

interface FollowedReports {
  userId: string
  since: Date
  showNsfw: boolean
}

export class FollowedGamesRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  countFollowed(userId: string): Promise<number> {
    return this.prisma.gameFollow.count({
      where: { userId, game: { status: ApprovalStatus.APPROVED } },
    })
  }

  /** New reports per followed game, one entry for each kind of report. */
  async countNewReports({ userId, since, showNsfw }: FollowedReports) {
    const followed = { game: { followers: { some: { userId } } }, createdAt: { gte: since } }
    const [handheld, pc] = await Promise.all([
      this.prisma.listing.groupBy({
        by: ['gameId'],
        where: { AND: [handheldReportListWhere({ ...PUBLIC_REPORTS, showNsfw }), followed] },
        _count: { _all: true },
      }),
      this.prisma.pcListing.groupBy({
        by: ['gameId'],
        where: {
          AND: [
            pcReportListWhere({ ...PUBLIC_REPORTS, showNsfw, includeWindowsGames: true }),
            followed,
          ],
        },
        _count: { _all: true },
      }),
    ])
    return [...handheld, ...pc].map(({ gameId, _count }) => ({ gameId, count: _count._all }))
  }

  countByRating(gameIds: string[], showNsfw: boolean) {
    return this.prisma.listing.groupBy({
      by: ['gameId', 'performanceId'],
      where: handheldReportListWhere({ ...PUBLIC_REPORTS, gameIds, showNsfw }),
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
