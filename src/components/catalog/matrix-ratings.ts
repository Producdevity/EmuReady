import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'

const NO_LABELS: ReadonlyMap<number, string> = new Map()

export function toMatrixRatings(
  ratings: RatingCounts,
  labels: ReadonlyMap<number, string> = NO_LABELS,
) {
  return ratings.map((count, index) => ({
    rank: index + 1,
    label: labels.get(index + 1) ?? '',
    count,
  }))
}
