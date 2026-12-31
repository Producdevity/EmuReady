import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { rankingPatterns, type TypedWord, wordPatterns } from '@/server/persistence/title-search'
import { searchGames } from '@orm/sql'

export interface GameTitleSearch {
  words: readonly TypedWord[]
  showAdultGames: boolean
  limit: number
}

export class GameSearchRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async findByTitle(search: GameTitleSearch) {
    const { wholeTitle, wordStart } = rankingPatterns(search.words)
    const rows = await this.prisma.$queryRawTyped(
      searchGames(
        wordPatterns(search.words),
        { patterns: [...wholeTitle, ...wordStart] },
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
