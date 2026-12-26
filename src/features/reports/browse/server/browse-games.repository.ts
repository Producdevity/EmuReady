import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type Prisma } from '@orm/client'
import { BROWSE_GAME_SELECT, GAME_KEY_SELECT } from './persistence/browse-games.prisma'

export class BrowseGamesRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  keys(where: Prisma.GameWhereInput) {
    return this.prisma.game.findMany({ where, select: GAME_KEY_SELECT })
  }

  async systemIdsByGame(where?: Prisma.GameWhereInput): Promise<ReadonlyMap<string, string>> {
    const games = await this.prisma.game.findMany({ where, select: { id: true, systemId: true } })
    return new Map(games.map((game) => [game.id, game.systemId]))
  }

  byIds(ids: string[]) {
    return this.prisma.game.findMany({ where: { id: { in: ids } }, select: BROWSE_GAME_SELECT })
  }
}
