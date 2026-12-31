import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { titlePatterns, type TypedWord } from '@/server/persistence/title-search'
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
    const { wholeTitle, start } = titlePatterns(search.words)
    const rows = await this.prisma.$queryRawTyped(
      searchGames(
        search.words.map(({ text, otherNumeral }) =>
          otherNumeral ? `${text}|${otherNumeral}` : text,
        ),
        wholeTitle,
        start,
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
