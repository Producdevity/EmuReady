import { expect, it } from 'vitest'
import { getRatingEnds, isRatingRange, ratingsBetween, shownRatingsText } from './shown-ratings'

const NAMES = ['Perfect', 'Great', 'Playable', 'Poor', 'Ingame', 'Intro', 'Loadable', 'Nothing']

it.each([
  { shown: [], isRange: true, text: 'Any' },
  { shown: [1], isRange: true, text: 'Perfect' },
  { shown: [1, 2, 3], isRange: true, text: 'Playable or better' },
  { shown: [2, 3, 4], isRange: true, text: 'Poor to Great' },
  { shown: [6, 7, 8], isRange: true, text: 'Intro or worse' },
  { shown: [4, 1], isRange: false, text: 'Perfect or Poor' },
])('says $text', ({ shown, isRange, text }) => {
  expect(shownRatingsText(shown, (rank) => NAMES[rank - 1])).toBe(text)
  expect(isRatingRange(shown)).toBe(isRange)
  if (isRange) expect(ratingsBetween(getRatingEnds(shown))).toEqual(shown)
})
