import { foldTitle, splitWords } from '@/features/games/title-match/server/title-words'
import { MAX_SEARCH_LENGTH } from '@/features/reports/browse/shared/report-filters.schemas'

export function searchTitleOf(title: string): string {
  const words = splitWords(foldTitle(title))
  const joined = words.map((_, start) =>
    Array.from(words.slice(start).join('')).slice(0, MAX_SEARCH_LENGTH).join(''),
  )
  return ` ${words.join(' ')} / ${joined.join(' ')} `
}
