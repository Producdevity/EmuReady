import { expect, it } from 'vitest'
import { logoSizeFor, PEG_GRIDS } from './peg-grid'

it.each(Object.entries(PEG_GRIDS))(
  'goes from Nothing on the left to Perfect on the right on the %s grid',
  (_, { columns, levels }) => {
    const levelsAt = (x: number) =>
      levels.flatMap((places, level) => (places.some((place) => place.x === x) ? [level] : []))
    expect(levelsAt(0.5)).toEqual([0])
    expect(levelsAt(columns - 0.5)).toEqual([7])
  },
)

it('takes fewer pegs for a smaller logo', () => {
  expect([16, 24, 48, 171].map(logoSizeFor)).toEqual(['tiny', 'small', 'medium', 'large'])
})
