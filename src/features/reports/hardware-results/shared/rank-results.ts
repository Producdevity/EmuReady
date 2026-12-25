import { safeShare, toRatingShare } from '@/features/reports/shared/good-ratings'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'

interface Rated {
  ratings: RatingCounts
}

/** With fewer reports an entry comes last and nothing is called the best. */
const MIN_REPORTS_TO_RANK = 3
const Z_FOR_90_PERCENT_CONFIDENCE = 1.645

export function hasEnoughReportsToRank(rated: Rated): boolean {
  return toRatingShare(rated.ratings).total >= MIN_REPORTS_TO_RANK
}

/** The best results first, by the share of good reports that is safe to assume. */
export function rankByResults<Entry extends Rated>(entries: Iterable<Entry>): Entry[] {
  return [...entries]
    .map((entry) => {
      const share = toRatingShare(entry.ratings)
      return {
        entry,
        total: share.total,
        isRanked: share.total >= MIN_REPORTS_TO_RANK,
        safe: share.good === 0 ? 0 : safeShare(share, Z_FOR_90_PERCENT_CONFIDENCE),
      }
    })
    .toSorted(
      (a, b) => Number(b.isRanked) - Number(a.isRanked) || b.safe - a.safe || b.total - a.total,
    )
    .map(({ entry }) => entry)
}
