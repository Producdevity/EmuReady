import * as z from 'zod'
import { RATING_COUNT } from '@/data/ratings'

/** The first number counts reports with the best rating. */
export const RatingCountsSchema = z.array(z.number().int().min(0)).length(RATING_COUNT)
export type RatingCounts = z.output<typeof RatingCountsSchema>
