import { type z } from 'zod'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { GameReportsRepository } from './game-reports.repository'
import { mapGameReport } from './persistence/game-reports.prisma'
import {
  encodeGameReportsCursor,
  type GameReportsPageSchema,
  type GetGameReportsPageSchema,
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
    const hiddenUserIds = viewerId ? await this.userBlocks.hiddenUserIds(viewerId) : []
    const records = await this.repository.pageByGame({
      gameId: input.gameId,
      viewerId,
      hiddenUserIds,
      after: input.cursor,
      take: input.limit + 1,
    })

    const items = records.slice(0, input.limit)
    const last = items.at(-1)
    return {
      items: items.map(mapGameReport),
      nextCursor: records.length > input.limit && last ? encodeGameReportsCursor(last) : null,
    }
  }
}

export function createGameReportsService(prisma: PrismaRepositoryClient): GameReportsService {
  return new GameReportsService(new GameReportsRepository(prisma), new UserBlockRepository(prisma))
}
