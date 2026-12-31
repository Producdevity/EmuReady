import { describe, expect, it } from 'vitest'
import { MAX_SEARCH_LENGTH } from '@/features/reports/browse/shared/report-filters.schemas'
import { everyWordMatches } from '@/features/reports/server/report-search'
import { typedWords } from './title-search'

describe('a very long search', () => {
  const search = 'ab '.repeat(MAX_SEARCH_LENGTH)
  const words = Math.ceil(MAX_SEARCH_LENGTH / 'ab '.length)

  it('uses only its first words for titles', () => {
    expect(typedWords(search)).toHaveLength(words)
  })

  it('counts the letters of a ligature', () => {
    const [word] = typedWords('ﬃ'.repeat(MAX_SEARCH_LENGTH))
    expect(word?.text).toHaveLength(MAX_SEARCH_LENGTH)
  })

  it('uses only its first words for reports', () => {
    const where = everyWordMatches(search, ({ game }) => [{ game }])
    expect(where).toHaveProperty('AND.length', words)
  })
})
