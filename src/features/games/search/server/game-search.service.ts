import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { normalizeString, normalizeWhitespace } from '@/utils/text'
import { GameSearchRepository } from './game-search.repository'

const RESULT_LIMIT = 6

export class GameSearchService {
  constructor(private readonly repository: GameSearchRepository) {}

  search(query: string, showAdultGames: boolean) {
    return this.repository.findByTitle({
      title: normalizeWhitespace(normalizeString(query)),
      showAdultGames,
      limit: RESULT_LIMIT,
    })
  }
}

export function createGameSearchService(prisma: PrismaRepositoryClient): GameSearchService {
  return new GameSearchService(new GameSearchRepository(prisma))
}
