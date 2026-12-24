import { type RatingCounts } from '@/features/reports/browse/shared/report-browse.schemas'

/** The number of reports with a rating of at least `minRating`; rank 1 is the best. */
export function countReports(ratings: RatingCounts, minRating = ratings.length): number {
  return ratings.slice(0, minRating).reduce((total, count) => total + count, 0)
}
