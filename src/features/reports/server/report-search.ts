import { MAX_SEARCH_LENGTH } from '@/features/reports/browse/shared/report-filters.schemas'
import { gameTitleWhere, MATCHES_NOTHING, typedWords } from '@/server/persistence/title-search'
import { escapeLikePattern } from '@/server/utils/query-builders'
import { Prisma } from '@orm/client'

export interface TextFilter {
  contains: string
  mode: Prisma.QueryMode
}

interface SearchedWord {
  game: Prisma.GameWhereInput
  text: TextFilter
}

function publicSearchFields({ game, text }: SearchedWord) {
  return [{ game }, { emulator: { name: text } }, { notes: text }]
}

export function handheldHardwareFields(filter: TextFilter) {
  return [{ device: { modelName: filter } }, { device: { brand: { name: filter } } }]
}

export function pcHardwareFields(filter: TextFilter) {
  return [
    { cpu: { modelName: filter } },
    { cpu: { brand: { name: filter } } },
    { gpu: { modelName: filter } },
    { gpu: { brand: { name: filter } } },
  ]
}

export function everyWordMatches<Where>(
  search: string | null | undefined,
  fields: (word: SearchedWord) => Where[],
): { AND: { OR: Where[] }[] } | typeof MATCHES_NOTHING | undefined {
  if (!search?.trim()) return undefined
  const words = search
    .slice(0, MAX_SEARCH_LENGTH)
    .split(/\s+/)
    .filter((word) => typedWords(word).length > 0)
  if (words.length === 0) return MATCHES_NOTHING
  return {
    AND: words.map((word) => ({
      OR: fields({
        game: gameTitleWhere(word),
        text: { contains: escapeLikePattern(word), mode: Prisma.QueryMode.insensitive },
      }),
    })),
  }
}

export function handheldReportSearchWhere(
  search: string | null | undefined,
): Prisma.ListingWhereInput | undefined {
  return everyWordMatches<Prisma.ListingWhereInput>(search, (word) => [
    ...publicSearchFields(word),
    ...handheldHardwareFields(word.text),
  ])
}

export function pcReportSearchWhere(
  search: string | null | undefined,
): Prisma.PcListingWhereInput | undefined {
  return everyWordMatches<Prisma.PcListingWhereInput>(search, (word) => [
    ...publicSearchFields(word),
    ...pcHardwareFields(word.text),
  ])
}
