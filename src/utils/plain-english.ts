/** Common English words that notes in other languages do not use. */
const ENGLISH_WORDS = new Set(
  `the and with this that these those but not are it its have has had you your when while from after before can
  cannot will would should could of to if or at be been there they their which what than then some any every
  only also just because without during through does did doesn't didn't don't can't isn't won't wasn't it's i'm
  i've my works runs loads starts gets needs seems boots makes played tested tried using`.split(
    /\s+/,
  ),
)
const MIN_ENGLISH_SHARE = 0.25

/** Recognizes most English notes without loading the language detector. */
export function isPlainEnglish(text: string): boolean {
  if (/[^\p{Script=Latin}\P{L}]|[\u00c0-\u024f]/u.test(text)) return false
  const words =
    text
      .toLowerCase()
      .replaceAll('’', "'")
      .match(/[a-z']+/g) ?? []
  const englishCount = words.filter((word) => ENGLISH_WORDS.has(word)).length

  return englishCount > 0 && englishCount / words.length >= MIN_ENGLISH_SHARE
}
