import { RATING_COUNT } from '@/data/ratings'
import { joinNames } from '@/utils/text'

/** The ranks that are shown, 1 is the best. None means all of them. */
export type ShownRatings = readonly number[]

interface RatingEnds {
  worst: number
  best: number
}

export function getRatingEnds(shown: ShownRatings): RatingEnds {
  return shown.length === 0
    ? { worst: RATING_COUNT, best: 1 }
    : { worst: Math.max(...shown), best: Math.min(...shown) }
}

export function ratingsBetween({ worst, best }: RatingEnds): number[] {
  if (best === 1 && worst === RATING_COUNT) return []
  return Array.from({ length: worst - best + 1 }, (_, index) => best + index)
}

export function isRatingShown(shown: ShownRatings, rank: number): boolean {
  return shown.length === 0 || shown.includes(rank)
}

/** Ratings without a gap, as the two ends of the slider can choose them. */
export function isRatingRange(shown: ShownRatings): boolean {
  return shown.length === ratingsBetween(getRatingEnds(shown)).length
}

/** "Great or better", "Poor to Great" or, with gaps, "Perfect or Poor". */
export function shownRatingsText(shown: ShownRatings, nameOf: (rank: number) => string): string {
  if (shown.length === 0) return 'Any'
  if (shown.length === 1 || !isRatingRange(shown)) {
    return joinNames(shown.toSorted((a, b) => a - b).map(nameOf))
  }
  const { worst, best } = getRatingEnds(shown)
  if (best === 1) return `${nameOf(worst)} or better`
  if (worst === RATING_COUNT) return `${nameOf(best)} or worse`
  return `${nameOf(worst)} to ${nameOf(best)}`
}
