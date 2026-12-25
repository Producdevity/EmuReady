import { type RatingCounts } from './rating-counts.schemas'

/** Great, the lowest rating that still counts as good. */
export const WORST_GOOD_RANK = 2

/** With fewer reports, nothing is called the best and nothing runs well or poorly. */
export const MIN_REPORTS_TO_JUDGE = 5

export const RUNS_WELL_SHARE = 0.7
export const RUNS_POORLY_SHARE = 0.4

export interface RatingShare {
  /** Reports that say Great or better. */
  good: number
  total: number
}

export function runsWell({ good, total }: RatingShare): boolean {
  return total >= MIN_REPORTS_TO_JUDGE && good / total >= RUNS_WELL_SHARE
}

export function runsPoorly({ good, total }: RatingShare): boolean {
  return total >= MIN_REPORTS_TO_JUDGE && good / total < RUNS_POORLY_SHARE
}

export function toRatingShare(ratings: RatingCounts): RatingShare {
  return {
    good: countRatings(ratings.slice(0, WORST_GOOD_RANK)),
    total: countRatings(ratings),
  }
}

function countRatings(ratings: RatingCounts): number {
  return ratings.reduce((total, count) => total + count, 0)
}

const Z_FOR_95_PERCENT_CONFIDENCE = 1.96

/** The share of good reports that is safe to assume, so 25 of 29 beats 5 of 5. */
export function safeShare({ good, total }: RatingShare, z = Z_FOR_95_PERCENT_CONFIDENCE): number {
  const share = good / total
  const z2 = z ** 2
  const spread = Math.sqrt((share * (1 - share) + z2 / (4 * total)) / total)
  return (share + z2 / (2 * total) - z * spread) / (1 + z2 / total)
}

/** Null when no entry has enough reports, or none of them says Great or better. */
export function findBest<Entry extends RatingShare>(entries: Iterable<Entry>): Entry | null {
  const [best] = [...entries]
    .filter((entry) => entry.total >= MIN_REPORTS_TO_JUDGE && entry.good > 0)
    .toSorted((a, b) => safeShare(b) - safeShare(a))
  return best ?? null
}
