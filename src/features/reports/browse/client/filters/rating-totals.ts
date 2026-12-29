import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { isRatingShown, type ShownRatings } from '@/utils/shown-ratings'

export function countReports(ratings: RatingCounts, shown: ShownRatings = []): number {
  return ratings.reduce(
    (total, count, index) => (isRatingShown(shown, index + 1) ? total + count : total),
    0,
  )
}
