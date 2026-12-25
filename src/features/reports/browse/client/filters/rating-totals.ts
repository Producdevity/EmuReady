import { type RatingCounts } from '@/features/reports/browse/shared/report-browse.schemas'
import { isRatingShown, type ShownRatings } from '@/utils/shown-ratings'

/** The number of reports with one of the shown ratings. */
export function countReports(ratings: RatingCounts, shown: ShownRatings = []): number {
  return ratings.reduce(
    (total, count, index) => (isRatingShown(shown, index + 1) ? total + count : total),
    0,
  )
}
