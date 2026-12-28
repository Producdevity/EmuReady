import { z } from 'zod'

export const RATING_COUNT = 8

export const RatingCountsSchema = z.array(z.number().int().nonnegative()).length(RATING_COUNT)

export function emptyRatingCounts() {
  return Array.from({ length: RATING_COUNT }, () => 0)
}
