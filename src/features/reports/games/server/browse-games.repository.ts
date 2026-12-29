import {
  handheldReportListWhere,
  pcReportListWhere,
} from '@/features/reports/server/report-list-where'
import { ANONYMOUS_VIEWER } from '@/features/reports/server/report-visibility.policy'
import { verdictRank } from '@/features/reports/shared/verdict-rank'
import { type MobileGame, mobileGameSelect } from '@/server/persistence/mobile-game.prisma'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { adultGamesWhere } from '@/server/policies/game-visibility.policy'
import { ApprovalStatus, type Prisma } from '@orm/client'

const PUBLIC_REPORTS = {
  approvalStatus: ApprovalStatus.APPROVED,
  viewer: ANONYMOUS_VIEWER,
  showNsfw: true,
}

const GAME_CARD_SELECT = {
  id: true,
  title: true,
  imageUrl: true,
  boxartUrl: true,
  system: { select: { id: true, name: true, key: true } },
} satisfies Prisma.GameSelect

export type GameCard = Prisma.GameGetPayload<{ select: typeof GAME_CARD_SELECT }>

export interface BrowsedGame {
  id: string
  title: string
  normalizedTitle: string | null
  coverUrl: string | null
  systemId: string
  isErotic: boolean
  reportCount: number
  latestReportAt: Date | null
}

interface DeviceRating {
  rank: number | null
  latestReportAt: Date | null
}

/** By game ID. */
export type DeviceRatings = ReadonlyMap<string, DeviceRating>

export class BrowseGamesRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async games(): Promise<BrowsedGame[]> {
    const [games, handheld, pc] = await Promise.all([
      this.prisma.game.findMany({
        where: { status: ApprovalStatus.APPROVED },
        select: {
          id: true,
          title: true,
          normalizedTitle: true,
          imageUrl: true,
          boxartUrl: true,
          systemId: true,
          isErotic: true,
        },
      }),
      this.prisma.listing.groupBy({
        by: ['gameId'],
        where: handheldReportListWhere(PUBLIC_REPORTS),
        _count: { _all: true },
        _max: { createdAt: true },
      }),
      this.prisma.pcListing.groupBy({
        by: ['gameId'],
        where: pcReportListWhere({ ...PUBLIC_REPORTS, includeWindowsGames: true }),
        _count: { _all: true },
        _max: { createdAt: true },
      }),
    ])
    const reportsOf = Map.groupBy([...handheld, ...pc], (group) => group.gameId)
    return games.map(({ boxartUrl, imageUrl, ...game }) => {
      const groups = reportsOf.get(game.id) ?? []
      return {
        ...game,
        coverUrl: boxartUrl ?? imageUrl,
        reportCount: groups.reduce((total, group) => total + group._count._all, 0),
        latestReportAt: latestReport(groups),
      }
    })
  }

  async deviceRatings(deviceId?: string): Promise<DeviceRatings> {
    const [groups, scales] = await Promise.all([
      this.prisma.listing.groupBy({
        by: ['gameId', 'performanceId'],
        where: handheldReportListWhere({
          ...PUBLIC_REPORTS,
          deviceIds: deviceId ? [deviceId] : undefined,
        }),
        _count: { _all: true },
        _max: { createdAt: true },
      }),
      this.prisma.performanceScale.findMany({ select: { id: true, rank: true } }),
    ])
    const rankOf = new Map(scales.map(({ id, rank }) => [id, rank]))
    return new Map(
      [...Map.groupBy(groups, ({ gameId }) => gameId)].map(([gameId, ofGame]) => {
        const counts = ofGame.flatMap(({ performanceId, _count }): [number, number][] => {
          const rank = rankOf.get(performanceId)
          return rank === undefined ? [] : [[rank, _count._all]]
        })
        return [
          gameId,
          {
            rank: verdictRank(new Map(counts)),
            latestReportAt: latestReport(ofGame),
          },
        ]
      }),
    )
  }

  mobileCards(gameIds: string[], showAdultGames: boolean): Promise<MobileGame[]> {
    return this.prisma.game.findMany({
      where: {
        id: { in: gameIds },
        status: ApprovalStatus.APPROVED,
        ...adultGamesWhere(showAdultGames),
      },
      select: mobileGameSelect(),
    })
  }

  cards(gameIds: string[]): Promise<GameCard[]> {
    return this.prisma.game.findMany({
      where: { id: { in: gameIds } },
      select: GAME_CARD_SELECT,
    })
  }
}

function latestReport(groups: { _max: { createdAt: Date | null } }[]) {
  return groups.reduce<Date | null>(
    (latest, { _max }) =>
      _max.createdAt && (!latest || _max.createdAt > latest) ? _max.createdAt : latest,
    null,
  )
}
