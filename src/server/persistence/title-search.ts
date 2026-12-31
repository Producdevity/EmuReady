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

export interface TitleSpelling {
  wholeTitle: string
  start: string
}

export function titleSpellings(words: readonly TypedWord[]): TitleSpelling[] {
  const typed = words.map(({ text }) => text)
  const converted = words.map(({ text, otherNumeral }) => otherNumeral?.trim() ?? text)
  return [
    { wholeTitle: ` ${typed.join('')} `, start: ` ${typed.join(' ')}` },
    { wholeTitle: ` ${converted.join('')} `, start: ` ${converted.join(' ')} ` },
  ]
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
