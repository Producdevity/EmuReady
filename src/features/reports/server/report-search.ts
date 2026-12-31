import { gameTitleWhere } from '@/server/persistence/title-search'
import { escapeLikePattern } from '@/server/utils/query-builders'
import { Prisma } from '@orm/client'

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u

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
): { AND: { OR: Where[] }[] } | undefined {
  const words = search?.split(/\s+/).filter((word) => LETTER_OR_DIGIT.test(word)) ?? []
  if (words.length === 0) return undefined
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
