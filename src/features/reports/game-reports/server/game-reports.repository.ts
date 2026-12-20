import {
  handheldReportListWhere,
  pcReportListWhere,
} from '@/features/reports/server/report-list-where'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { andWhere } from '@/server/utils/user-block-filters'
import { Prisma } from '@orm/client'
import {
  GAME_REPORT_PAGE_SELECT,
  PC_GAME_REPORT_PAGE_SELECT,
  type GameReportPageRecord,
  type PcGameReportPageRecord,
} from './persistence/game-reports.prisma'
import type { GameReportsCursor } from '../shared/game-reports.schemas'

interface PageByGameInput {
  gameId: string
  viewer: ListViewer
  hiddenUserIds: readonly string[]
  after: GameReportsCursor | undefined
  take: number
}

function afterCursorWhere(
  cursor: GameReportsCursor,
): Prisma.ListingWhereInput & Prisma.PcListingWhereInput {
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
    const visible = handheldReportListWhere(
      {
        gameId: input.gameId,
        approvedOrOwnPending: true,
        viewer: input.viewer,
        showNsfw: input.viewer.showNsfw ?? undefined,
      },
      input.hiddenUserIds,
    )

    return this.prisma.listing.findMany({
      where: andWhere(visible, input.after ? afterCursorWhere(input.after) : undefined),
      orderBy: [{ createdAt: Prisma.SortOrder.desc }, { id: Prisma.SortOrder.desc }],
      take: input.take,
      select: GAME_REPORT_PAGE_SELECT,
    })
  }

  async pcPageByGame(input: PageByGameInput): Promise<PcGameReportPageRecord[]> {
    const visible = pcReportListWhere(
      {
        gameId: input.gameId,
        approvedOrOwnPending: true,
        viewer: input.viewer,
        showNsfw: input.viewer.showNsfw ?? undefined,
      },
      input.hiddenUserIds,
    )

    return this.prisma.pcListing.findMany({
      where: andWhere(visible, input.after ? afterCursorWhere(input.after) : undefined),
      orderBy: [{ createdAt: Prisma.SortOrder.desc }, { id: Prisma.SortOrder.desc }],
      take: input.take,
      select: PC_GAME_REPORT_PAGE_SELECT,
    })
  }
}
