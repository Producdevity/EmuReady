const LETTERS: Readonly<Record<string, string>> = {
  ø: 'o',
  æ: 'ae',
  œ: 'oe',
  ß: 'ss',
  ł: 'l',
  đ: 'd',
}

const FILLER_WORDS: ReadonlySet<string> = new Set(['the', 'a', 'an', 'and', 'version'])
/** Words that name an edition of a game, not another game. */
const EDITION_WORDS: ReadonlySet<string> = new Set(
  (
    'edition deluxe special complete goty game of year remaster remastered hd definitive ultimate ' +
    'enhanced directors cut platinum premium gold anniversary collectors limited standard digital'
  ).split(' '),
)
/** Names some lists put in front of a title, also as a possessive. */
const BRANDS = ['disney pixar', 'disney', 'marvel', 'tom clancy', 'sid meier', 'ea sports'].map(
  (brand) => brand.split(' '),
)

/** Titles write it as a sign too, which is not looked for. */
const PLUS = 'plus'

const TENS = ['', 'x', 'xx', 'xxx']
const UNITS = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix']
const ROMAN_NUMERALS = TENS.flatMap((tens) => UNITS.map((units) => tens + units))
const ROMAN_TEN = 'x'

const JAPANESE = '\u3040-\u30ff\u3400-\u9fff'
const AROUND_JAPANESE = new RegExp(
  `(?<=[${JAPANESE}])(?=[a-z0-9])|(?<=[a-z0-9])(?=[${JAPANESE}])`,
  'g',
)
const IN_BRACKETS = /\([^()]*\)|\[[^[\]]*\]/g

function isNumber(word: string): boolean {
  return /^\d+$/.test(word)
}

function toArabic(word: string): string {
  const number = ROMAN_NUMERALS.indexOf(word)
  return number < 0 ? word.replace(/^0+(?=\d+$)/, '') : String(number)
}

function toRoman(word: string): string {
  return isNumber(word) ? (ROMAN_NUMERALS[Number(word)] ?? word) : word
}

export function xToTen(word: string): string {
  return word === ROMAN_TEN ? '10' : word
}

function withoutBrand(words: readonly string[]): readonly string[] {
  const brand = BRANDS.find((names) =>
    names.every((name, index) => words[index] === name || words[index] === `${name}s`),
  )
  return brand && words.length > brand.length ? words.slice(brand.length) : words
}

function orAll(words: readonly string[], keep: (word: string) => boolean): readonly string[] {
  const kept = words.filter(keep)
  return kept.length > 0 ? kept : words
}

export function withoutEdition(words: readonly string[]): readonly string[] {
  return orAll(withoutBrand(words), (word) => !EDITION_WORDS.has(word))
}

/** The words two spellings of one title share. A lone X stays X: Mega Man X is not Mega Man 10. */
export function titleWords(title: string): readonly string[] {
  const words = title
    .replace(/[™®©'’‘`´]/g, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[øæœßłđ]/g, (letter) => LETTERS[letter] ?? letter)
    .replace(AROUND_JAPANESE, ' ')
    .replace(/(?<=[\p{L}\p{N}])\+(?!\s*[\p{L}\p{N}])/gu, ` ${PLUS} `)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
  const meaningful = orAll(words, (word) => !FILLER_WORDS.has(word))
  return meaningful.map((word) => (word === ROMAN_TEN ? word : toArabic(word)))
}

/** "Pokémon X/Y" stands for "Pokémon X" and "Pokémon Y". */
function pairedTitles(title: string): string[] {
  const [first = '', ...others] = title.split('/').map((part) => part.trim())
  if (others.length === 0) return []
  const words = first.split(/\s+/)
  return [
    first,
    ...others.map((other) => [...words.slice(0, -other.split(/\s+/).length), other].join(' ')),
  ]
}

/** What a game's title can stand for: all of it, without its brackets, or one title of a pair. */
export function titleReadings(title: string): (readonly string[])[] {
  const readings = [title, title.replace(IN_BRACKETS, ' '), ...pairedTitles(title)]
  return [...new Set(readings)].map(titleWords)
}

function isSearchable(word: string): boolean {
  return word.length > 1 || /[^a-z]/.test(word)
}

/** The form the titles have in findGamesByTitles.sql. */
function toKey(text: string): string {
  return text.normalize('NFKD').replace(/[\u3099\u309a]/g, '')
}

function searchableTexts(words: readonly string[]): string[] {
  return words.flatMap((word) => word.split(/\d+/)).filter(isSearchable)
}

/**
 * Texts to look for in the titles, as alternatives of which a title needs all texts of one. The
 * first leaves out what a title can lack or spell in another way: numbers, brands and editions.
 * The others keep those, so a game is also found in a series of any length.
 */
export function titleSearches(words: readonly string[]): string[][] {
  if (words.length === 0) return []
  const named = orAll(withoutEdition(words), (word) => word !== PLUS)
  const texts = searchableTexts(named)
  if (texts.length > 0) {
    const numbers = named.filter((word) => /\d/.test(word))
    return distinct([
      texts,
      [...texts, ...numbers],
      [...texts, ...numbers.map(toRoman)],
      searchableTexts(words.filter((word) => word !== PLUS)),
    ])
  }
  const counted = named.length > 1 && named.at(-1) === '1' ? named.slice(0, -1) : named
  return distinct(
    [counted, counted.map(xToTen), counted.map(toRoman)].map((spelling) => [spelling.join('')]),
  )
}

function distinct(searches: readonly (readonly string[])[]): string[][] {
  const keys = searches.map((texts) => [...new Set(texts.map(toKey))])
  return [...new Map(keys.map((texts) => [texts.join(' '), texts])).values()]
}
