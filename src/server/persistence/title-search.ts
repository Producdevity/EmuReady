import {
  foldTitle,
  splitWords,
  toArabic,
  toRoman,
} from '@/features/games/title-match/server/title-words'
import { type Prisma } from '@orm/client'

export interface TypedWord {
  text: string
  otherNumeral: string | null
}

function otherNumeralOf(word: string): string | null {
  const arabic = toArabic(word)
  const other = arabic === word ? toRoman(word) : arabic
  return other === word ? null : ` ${other} `
}

export function typedWords(search: string | null | undefined): TypedWord[] {
  return splitWords(foldTitle(search ?? '')).map((text) => ({
    text,
    otherNumeral: otherNumeralOf(text),
  }))
}

export interface TitlePatterns {
  wholeTitle: string
  start: string
}

export function titlePatterns(words: readonly TypedWord[]): TitlePatterns {
  const spelled = words.map(({ text, otherNumeral }) =>
    otherNumeral ? `(?:${text}|${otherNumeral.trim()})` : text,
  )
  const last = words.at(-1)
  const unfinished = last?.otherNumeral
    ? `(?:${last.text}|${last.otherNumeral.trim()} )`
    : last?.text
  return {
    wholeTitle: ` ${spelled.join('')} $`,
    start: ` ${[...spelled.slice(0, -1), unfinished].join(' ')}`,
  }
}

export function gameTitleWhere(search: string | null | undefined): Prisma.GameWhereInput {
  const words = typedWords(search)
  if (words.length === 0) return {}
  return {
    AND: words.map(({ text, otherNumeral }) => ({
      OR: [text, ...(otherNumeral ? [otherNumeral] : [])].map((contains) => ({
        searchTitle: { contains },
      })),
    })),
  }
}
