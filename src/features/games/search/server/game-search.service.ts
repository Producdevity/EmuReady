import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { typedWords } from '@/server/persistence/title-search'
import { GameSearchRepository } from './game-search.repository'

const RESULT_LIMIT = 6

export class GameSearchService {
  constructor(private readonly repository: GameSearchRepository) {}

  async search(query: string, showAdultGames: boolean) {
    const words = typedWords(query)
    if (words.length === 0) return { games: [], total: 0 }
    return this.repository.findByTitle({ words, showAdultGames, limit: RESULT_LIMIT })
  }
}

export function createGameSearchService(prisma: PrismaRepositoryClient): GameSearchService {
  return new GameSearchService(new GameSearchRepository(prisma))
}
