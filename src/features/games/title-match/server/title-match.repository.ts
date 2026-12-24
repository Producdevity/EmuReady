import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { escapeLikePattern } from '@/server/utils/query-builders'
import { findGamesByTitles } from '@orm/sql'
import type { TitleCandidate } from '@/features/games/title-match/shared/title-match.schemas'

const GAMES_PER_LOOKUP = 100

export interface TitleLookup {
  entry: number
  systemId: string
  texts: readonly string[]
}

export interface FoundTitle extends TitleCandidate {
  entry: number
}

export class TitleMatchRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async findByTitles(
    lookups: readonly TitleLookup[],
    showAdultGames: boolean,
  ): Promise<FoundTitle[]> {
    const rows = await this.prisma.$queryRawTyped(
      findGamesByTitles(
        {
          lookups: lookups.map(({ entry, systemId, texts }) => ({
            entry,
            systemId,
            patterns: texts.map((text) => `%${escapeLikePattern(text)}%`),
          })),
        },
        showAdultGames,
        GAMES_PER_LOOKUP,
      ),
    )
    return rows.flatMap(({ entry, handheldReportCount, ...game }) =>
      entry === null ? [] : [{ ...game, entry, handheldReportCount: handheldReportCount ?? 0 }],
    )
  }
}
