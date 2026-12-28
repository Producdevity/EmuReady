import { describe, expect, it } from 'vitest'
import { compareLikeness, titleLikeness } from './title-likeness'
import { titleWords } from './title-words'

function relation(asked: string, known: string) {
  return titleLikeness(titleWords(asked), known).relation
}

describe('titleLikeness', () => {
  it.each([
    ['Metroid Prime II - Echoes', 'Metroid Prime 2: Echoes', 'same'],
    ['Megaman X4', 'Mega Man X4', 'same'],
    ['God of War', 'God of War (2018)', 'same'],
    ['Pokemon Shield', 'Pokémon Sword/Shield', 'same'],
    ['Final Fantasy 10', 'Final Fantasy X', 'edition'],
    ['Pikmin 1', 'Pikmin', 'edition'],
    ['Splinter Cell', 'Tom Clancy’s Splinter Cell', 'edition'],
    ['Kingdom Hearts II - Special Edition', 'Kingdom Hearts II', 'edition'],
    ['Metal Gear Solid 2', 'Metal Gear Solid 2: Sons of Liberty', 'longer'],
    ['Metal Gear Solid', 'Metal Gear Solid 2: Sons of Liberty', 'other'],
    ['Dragon Quest I & II', 'Dragon Quest XII', 'other'],
    ['Marvel Super', 'Super Mario World', 'other'],
  ])('%s, %s: %s', (asked, known, expected) => {
    expect(relation(asked, known)).toBe(expected)
  })

  it('puts the title with fewer extra words first', () => {
    const asked = titleWords('Grand Theft Auto')
    const near = titleLikeness(asked, 'Grand Theft Auto: Vice City')
    const far = titleLikeness(asked, 'Grand Theft Auto: Vice City Stories')
    expect(compareLikeness(near, far)).toBeLessThan(0)
  })
})
