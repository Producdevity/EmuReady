import { expect, it } from 'vitest'
import { describeMostChosen, getMostChosen } from './most-chosen'

function describe(perfect: number, great: number, nothing = 0) {
  const mostChosen = getMostChosen([
    { rank: 1, label: 'Perfect', count: perfect },
    { rank: 2, label: 'Great', count: great },
    { rank: 8, label: 'Nothing', count: nothing },
  ])
  return mostChosen && describeMostChosen(mostChosen)
}

it.each([
  [3, 2, '3 of 5 reports say Perfect'],
  [1, 4, '4 of 5 reports say Great'],
  [2, 2, '2 of 4 reports say Perfect'],
  [1, 0, 'The only report says Perfect'],
  [0, 2, 'Both reports say Great'],
  [0, 7, 'All 7 reports say Great'],
])('names the rating of most reports for %i Perfect and %i Great', (perfect, great, text) => {
  expect(describe(perfect, great)).toBe(text)
})

it('has no answer without reports', () => {
  expect(describe(0, 0)).toBeNull()
})
