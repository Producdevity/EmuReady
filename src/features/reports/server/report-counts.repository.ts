import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type Prisma } from '@orm/client'

/** The reports of one kind that the filters and the viewer allow. */
export type ReportScope =
  | { type: 'handheld'; where: Prisma.ListingWhereInput }
  | { type: 'pc'; where: Prisma.PcListingWhereInput }

export interface ReportGroup<Key> {
  key: Key
  performanceId: number
  count: number
}

type SharedColumn = 'emulatorId' | 'gameId'

const COUNT = { _all: true } as const

export class ReportCountsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async systemIdsByGame(gameIds?: string[]) {
    const games = await this.prisma.game.findMany({
      where: gameIds ? { id: { in: gameIds } } : undefined,
      select: { id: true, systemId: true },
    })
    return new Map(games.map((game) => [game.id, game.systemId]))
  }

  /** The best rating first. */
  ratingScale() {
    return this.prisma.performanceScale.findMany({
      select: { id: true, rank: true, label: true },
      orderBy: { rank: 'asc' },
    })
  }

  async rankByPerformanceId(): Promise<ReadonlyMap<number, number>> {
    const scale = await this.ratingScale()
    return new Map(scale.map((rating) => [rating.id, rating.rank]))
  }

  async byRating(scope: ReportScope): Promise<ReportGroup<null>[]> {
    const groups =
      scope.type === 'handheld'
        ? await this.prisma.listing.groupBy({
            by: ['performanceId'],
            where: scope.where,
            _count: COUNT,
          })
        : await this.prisma.pcListing.groupBy({
            by: ['performanceId'],
            where: scope.where,
            _count: COUNT,
          })
    return groups.map((group) => ({
      key: null,
      performanceId: group.performanceId,
      count: group._count._all,
    }))
  }

  /** When the newest report of each rating was added. */
  async newestByRating(scope: ReportScope): Promise<ReadonlyMap<number, Date | null>> {
    const groups =
      scope.type === 'handheld'
        ? await this.prisma.listing.groupBy({
            by: ['performanceId'],
            where: scope.where,
            _max: { createdAt: true },
          })
        : await this.prisma.pcListing.groupBy({
            by: ['performanceId'],
            where: scope.where,
            _max: { createdAt: true },
          })
    return new Map(groups.map((group) => [group.performanceId, group._max.createdAt]))
  }

  /** Counts per game or emulator, which both kinds have. */
  by(column: SharedColumn, scope: ReportScope): Promise<ReportGroup<string | null>[]> {
    return scope.type === 'handheld'
      ? this.handheldBy(column, scope.where)
      : this.pcBy(column, scope.where)
  }

  /** Counts of these games only. */
  byGames(gameIds: string[], scope: ReportScope): Promise<ReportGroup<string | null>[]> {
    const games = { gameId: { in: gameIds } }
    return scope.type === 'handheld'
      ? this.handheldBy('gameId', { AND: [scope.where, games] })
      : this.pcBy('gameId', { AND: [scope.where, games] })
  }

  async handheldBy(
    column: SharedColumn | 'deviceId',
    where: Prisma.ListingWhereInput,
  ): Promise<ReportGroup<string | null>[]> {
    const groups = await this.prisma.listing.groupBy({
      by: [column, 'performanceId'],
      where,
      _count: COUNT,
    })
    return groups.map((group) => ({
      key: group[column],
      performanceId: group.performanceId,
      count: group._count._all,
    }))
  }

  /** A report without a graphics card has the key null in `gpuId`. */
  async pcBy(
    column: SharedColumn | 'cpuId' | 'gpuId' | 'os',
    where: Prisma.PcListingWhereInput,
  ): Promise<ReportGroup<string | null>[]> {
    const groups = await this.prisma.pcListing.groupBy({
      by: [column, 'performanceId'],
      where,
      _count: COUNT,
    })
    return groups.map((group) => ({
      key: group[column],
      performanceId: group.performanceId,
      count: group._count._all,
    }))
  }

  async memorySizes(where: Prisma.PcListingWhereInput): Promise<number[]> {
    const sizes = await this.prisma.pcListing.groupBy({
      by: ['memorySize'],
      where,
      orderBy: { memorySize: 'asc' },
    })
    return sizes.map((size) => size.memorySize)
  }
}
