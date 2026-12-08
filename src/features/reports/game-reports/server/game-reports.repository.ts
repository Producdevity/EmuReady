import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { ListingsRepository } from '@/server/repositories/listings.repository'
import { andWhere } from '@/server/utils/user-block-filters'
import { Prisma } from '@orm/client'
import {
  GAME_REPORT_PAGE_SELECT,
  type GameReportPageRecord,
} from './persistence/game-reports.prisma'
import type { GameReportsCursor } from '../shared/game-reports.schemas'

interface PageByGameInput {
  gameId: string
  viewerId: string | null
  hiddenUserIds: readonly string[]
  after: GameReportsCursor | undefined
  take: number
}

function afterCursorWhere(cursor: GameReportsCursor): Prisma.ListingWhereInput {
  return {
    OR: [
      { createdAt: { lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, id: { lt: cursor.id } },
    ],
  }
}

export class GameReportsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async pageByGame(input: PageByGameInput): Promise<GameReportPageRecord[]> {
    // Same visibility as the legacy listings.byGame query, so both contracts show the same reports.
    const visible = ListingsRepository.buildListWhere(
      { gameId: input.gameId, userId: input.viewerId ?? undefined },
      input.hiddenUserIds,
    )

    return this.prisma.listing.findMany({
      where: andWhere(visible, input.after ? afterCursorWhere(input.after) : undefined),
      orderBy: [{ createdAt: Prisma.SortOrder.desc }, { id: Prisma.SortOrder.desc }],
      take: input.take,
      select: GAME_REPORT_PAGE_SELECT,
    })
  }
}
