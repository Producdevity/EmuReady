import {
  MAX_TITLE_CANDIDATES,
  type TitleCandidate,
  type TitleEntry,
  type TitleMatches,
} from '@/features/games/title-match/shared/title-match.schemas'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { compareLikeness, titleLikeness } from './title-likeness'
import { type FoundTitle, TitleMatchRepository } from './title-match.repository'
import { titleSearches, titleWords } from './title-words'

export class TitleMatchService {
  constructor(private readonly repository: Pick<TitleMatchRepository, 'findByTitles'>) {}

  async match(entries: readonly TitleEntry[], showAdultGames: boolean): Promise<TitleMatches> {
    const asked = entries.map(({ title, systemId }) => ({ words: titleWords(title), systemId }))
    const found = await this.repository.findByTitles(
      asked.flatMap(({ words, systemId }, entry) =>
        titleSearches(words).map((texts) => ({ entry, systemId, texts })),
      ),
      showAdultGames,
    )
    const foundByEntry = Map.groupBy(found, ({ entry }) => entry)
    return {
      matches: asked.map(({ words }, entry) => ({
        candidates: nearestFirst(words, foundByEntry.get(entry) ?? []),
      })),
    }
  }
}

function nearestFirst(words: readonly string[], found: readonly FoundTitle[]): TitleCandidate[] {
  return found
    .map(({ id, title, handheldReportCount }) => ({
      game: { id, title, handheldReportCount },
      likeness: titleLikeness(words, title),
    }))
    .sort(
      (a, b) =>
        compareLikeness(a.likeness, b.likeness) ||
        b.game.handheldReportCount - a.game.handheldReportCount ||
        a.game.title.localeCompare(b.game.title, 'en') ||
        a.game.id.localeCompare(b.game.id, 'en'),
    )
    .slice(0, MAX_TITLE_CANDIDATES)
    .map(({ game }) => game)
}

export function createTitleMatchService(prisma: PrismaRepositoryClient): TitleMatchService {
  return new TitleMatchService(new TitleMatchRepository(prisma))
}
