import { describe, expect, it } from 'vitest'
import { toTrackableSearchTerm } from './search'

describe('toTrackableSearchTerm', () => {
  it.each(['Zelda Breath of the Wild', 'Snapdragon 8 Gen 3', 'RP5 2024', 'Persona 5 Royal'])(
    'keeps game and hardware searches: %s',
    (term) => {
      expect(toTrackableSearchTerm(`  ${term} `)).toBe(term)
    },
  )

  it.each([
    'me@example.com',
    'contact someone@mail.co.uk',
    '+31 6 1234 5678',
    '4111-1111-1111-1111',
  ])('drops terms that look like personal data: %s', (term) => {
    expect(toTrackableSearchTerm(term)).toBeNull()
  })

  it('truncates to the GA parameter length limit', () => {
    expect(toTrackableSearchTerm('a'.repeat(150))).toHaveLength(100)
  })
})
