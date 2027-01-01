import { titleReadings, withoutEdition, xToTen } from './title-words'

const RELATIONS = [
  /** The same title but for spelling. */
  'same',
  /** Another edition, or the same title with a brand, or with its number left out or written as X. */
  'edition',
  /** The title asked for with more words, in the same part of a series. */
  'longer',
  'other',
] as const

export interface TitleLikeness {
  relation: (typeof RELATIONS)[number]
  otherWords: number
}

function joinWords(words: readonly string[]): string {
  return words.reduce(
    (joined, word) => joined + (/\d$/.test(joined) && /^\d/.test(word) ? ' ' : '') + word,
    '',
  )
}

/** Some lists number the first part of a series, and write part ten as X. */
function withUsualNumbers(words: readonly string[]): readonly string[] {
  const withoutFirst = words.length > 1 && words.at(-1) === '1' ? words.slice(0, -1) : words
  return withoutFirst.map(xToTen)
}

function numbersOf(words: readonly string[]): string {
  return words
    .map(xToTen)
    .filter((word) => /\d/.test(word))
    .sort()
    .join(' ')
}

function isPartOf(short: readonly string[], long: readonly string[]): boolean {
  let matched = 0
  for (const word of long) if (word === short[matched]) matched += 1
  return matched === short.length
}

/** Two titles are the same but for spelling when they share a key. */
export function titleKeys(title: string): string[] {
  return titleReadings(title).map(joinWords)
}

function countOtherWords(a: readonly string[], b: readonly string[]): number {
  const unmatched = [...b]
  let others = 0
  for (const word of a) {
    const index = unmatched.indexOf(word)
    if (index < 0) others += 1
    else unmatched.splice(index, 1)
  }
  return others + unmatched.length
}

function relationOf(asked: readonly string[], known: readonly string[]): TitleLikeness['relation'] {
  if (joinWords(asked) === joinWords(known)) return 'same'
  const [askedEdition, knownEdition] = [asked, known].map((words) =>
    joinWords(withUsualNumbers(withoutEdition(words))),
  )
  if (askedEdition === knownEdition) return 'edition'
  return isPartOf(asked, known) && numbersOf(asked) === numbersOf(known) ? 'longer' : 'other'
}

export function compareLikeness(a: TitleLikeness, b: TitleLikeness): number {
  return (
    RELATIONS.indexOf(a.relation) - RELATIONS.indexOf(b.relation) || a.otherWords - b.otherWords
  )
}

export function titleLikeness(asked: readonly string[], title: string): TitleLikeness {
  return titleReadings(title)
    .map((known) => ({
      relation: relationOf(asked, known),
      otherWords: countOtherWords(asked, known),
    }))
    .reduce((nearest, likeness) => (compareLikeness(likeness, nearest) < 0 ? likeness : nearest))
}
