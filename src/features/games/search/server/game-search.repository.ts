import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { escapeLikePattern } from '@/server/utils/query-builders'
import { searchGames } from '@orm/sql'

export interface GameTitleSearch {
  title: string
  showAdultGames: boolean
  limit: number
}

export class GameSearchRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async findByTitle(search: GameTitleSearch) {
    const title = escapeLikePattern(search.title)

    const rows = await this.prisma.$queryRawTyped(
      searchGames(
        title.split(' ').map((word) => `%${word}%`),
        search.title,
        `% ${title}%`,
        search.showAdultGames,
        search.limit,
      ),
    )
    return {
      games: rows.map(({ total: _total, ...game }) => ({
        ...game,
        reportCount: game.reportCount ?? 0,
      })),
      total: rows[0]?.total ?? 0,
    }
  }
}
