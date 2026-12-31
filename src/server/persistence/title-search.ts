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

/** Gives the same as gameSearchTitle in the database. */
export function searchTitleOf(title: string): string {
  const words = splitWords(foldTitle(title))
  return ` ${words.join(' ')} ${words.join('')} `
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
