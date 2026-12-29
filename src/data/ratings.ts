import { type PerformanceRank } from '@/types/api'

interface RatingColors {
  fill: string
  text: string
}

/** Rank 1 is the best rating. */
const ratingColors: Record<PerformanceRank, RatingColors> = {
  1: { fill: 'text-rating-perfect', text: 'text-rating-perfect-text' },
  2: { fill: 'text-rating-great', text: 'text-rating-great-text' },
  3: { fill: 'text-rating-playable', text: 'text-rating-playable-text' },
  4: { fill: 'text-rating-poor', text: 'text-rating-poor-text' },
  5: { fill: 'text-rating-ingame', text: 'text-rating-ingame-text' },
  6: { fill: 'text-rating-intro', text: 'text-rating-intro-text' },
  7: { fill: 'text-rating-loadable', text: 'text-rating-loadable-text' },
  8: { fill: 'text-rating-nothing', text: 'text-rating-nothing-text' },
}

const unknownRating: RatingColors = { fill: 'text-dot', text: 'text-soft' }

export const RATING_COUNT = Object.keys(ratingColors).length

export function getRatingColors(rank: PerformanceRank): RatingColors {
  return ratingColors[rank] ?? unknownRating
}
