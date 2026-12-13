import { type z } from 'zod'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { GameReportsRepository } from './game-reports.repository'
import { mapGameReport, mapPcGameReport } from './persistence/game-reports.prisma'
import {
  encodeGameReportsCursor,
  type GameReportsCursor,
  type GameReportsPageSchema,
  type GetGameReportsPageSchema,
  type PcGameReportsPageSchema,
} from '../shared/game-reports.schemas'

export class GameReportsService {
  constructor(
    private readonly repository: GameReportsRepository,
    private readonly userBlocks: UserBlockRepository,
  ) {}

  async page(
    input: z.output<typeof GetGameReportsPageSchema>,
    viewerId: string | null,
  ): Promise<z.output<typeof GameReportsPageSchema>> {
    const query = await this.pageQuery(input, viewerId)
    return pageOf(await this.repository.pageByGame(query), input.limit, mapGameReport)
  }

  async pcPage(
    input: z.output<typeof GetGameReportsPageSchema>,
    viewerId: string | null,
  ): Promise<z.output<typeof PcGameReportsPageSchema>> {
    const query = await this.pageQuery(input, viewerId)
    return pageOf(await this.repository.pcPageByGame(query), input.limit, mapPcGameReport)
  }

  private async pageQuery(
    input: z.output<typeof GetGameReportsPageSchema>,
    viewerId: string | null,
  ) {
    return {
      gameId: input.gameId,
      viewerId,
      hiddenUserIds: viewerId ? await this.userBlocks.hiddenUserIds(viewerId) : [],
      after: input.cursor,
      take: input.limit + 1,
    }
  }
}

// One extra record is fetched to tell whether another page follows.
function pageOf<Record extends GameReportsCursor, Item>(
  records: Record[],
  limit: number,
  map: (record: Record) => Item,
): { items: Item[]; nextCursor: string | null } {
  const items = records.slice(0, limit)
  const last = items.at(-1)
  return {
    items: items.map(map),
    nextCursor: records.length > limit && last ? encodeGameReportsCursor(last) : null,
  }
}

export function createGameReportsService(prisma: PrismaRepositoryClient): GameReportsService {
  return new GameReportsService(new GameReportsRepository(prisma), new UserBlockRepository(prisma))
}
