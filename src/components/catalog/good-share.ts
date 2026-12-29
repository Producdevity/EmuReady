import { toRatingShare } from '@/features/reports/shared/good-ratings'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'

export function goodPercentage(ratings: RatingCounts): string {
  const { good, total } = toRatingShare(ratings)
  return `${total === 0 ? 0 : Math.round((100 * good) / total)}%`
}

export function reportCountOf(ratings: RatingCounts): number {
  return toRatingShare(ratings).total
}
