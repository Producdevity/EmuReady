import {
  foldTitle,
  splitWords,
  toArabic,
  toRoman,
} from '@/features/games/title-match/server/title-words'
import { MAX_SEARCH_LENGTH } from '@/features/reports/browse/shared/report-filters.schemas'
import { type Prisma } from '@orm/client'

/** In Game.searchTitle, the words of the title stand before it and their joined spellings after it. */
const BORDER = '/'

export const MATCHES_NOTHING = { id: { in: [] } }

export interface TypedWord {
  text: string
  otherNumeral: string | null
}

function otherNumeralOf(word: string): string | null {
  const arabic = toArabic(word)
  const other = arabic === word ? toRoman(word) : arabic
  return other === word ? null : other
}

export function typedWords(search: string | null | undefined): TypedWord[] {
  return splitWords(foldTitle(search ?? '').slice(0, MAX_SEARCH_LENGTH)).map((text) => ({
    text,
    otherNumeral: otherNumeralOf(text),
  }))
}

export function wordPatterns(words: readonly TypedWord[]): string[] {
  return words.map(({ text, otherNumeral }) =>
    [`${text}.*${BORDER}`, ` ${text}`, ...(otherNumeral ? [` ${otherNumeral} `] : [])].join('|'),
  )
}

export interface RankingPatterns {
  wholeTitle: string[]
  titleStart: string[]
  wordStart: string[]
}

/** The typed spelling comes before the one with other numerals, and "2" as a word before "2010". */
export function rankingPatterns(words: readonly TypedWord[]): RankingPatterns {
  const typed = words.map(({ text }) => text)
  const either = words.map(({ text, otherNumeral }) =>
    otherNumeral ? `(?:${text}|${otherNumeral})` : text,
  )
  const joined = typed.join('')
  const end = words.at(-1)?.otherNumeral ? ' ' : ''
  const starts = [typed, either].map((spelling) => ` ${spelling.join(' ')}${end}`)
  return {
    wholeTitle: [`${BORDER} ${joined} `, `${BORDER} ${either.join('')} `],
    titleStart: [...starts.map((start) => `^${start}`), `${BORDER} ${joined}${end}`],
    wordStart: [...starts, ` ${joined}`],
  }
}

function isBlank(search: string | null | undefined): boolean {
  return !search?.trim()
}

export function gameTitleWhere(search: string | null | undefined): Prisma.GameWhereInput {
  if (isBlank(search)) return {}
  const words = typedWords(search)
  if (words.length === 0) return MATCHES_NOTHING
  return {
    AND: words.map(({ text, otherNumeral }) => ({
      // Prisma passes % to LIKE as a wildcard.
      OR: [`${text}%${BORDER}`, ` ${text}`, ...(otherNumeral ? [` ${otherNumeral} `] : [])].map(
        (contains) => ({ searchTitle: { contains } }),
      ),
    })),
  }
}

export function titleFilter(
  search: string | null | undefined,
): (searchTitle: string | null) => boolean {
  if (isBlank(search)) return () => true
  const patterns = wordPatterns(typedWords(search)).map((pattern) => new RegExp(pattern))
  return (searchTitle) =>
    patterns.length > 0 && patterns.every((pattern) => pattern.test(searchTitle ?? ''))
}
