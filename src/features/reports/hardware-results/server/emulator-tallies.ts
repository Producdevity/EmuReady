import { rankByResults } from '@/features/reports/hardware-results/shared/rank-results'
import { addRating, noRatings, totalOf } from '@/features/reports/server/rating-counts'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { type EmulatorTally } from './hardware-results.repository'

/** The emulators that have reports, the best results first. */
export function resultsPerEmulator(
  tallies: EmulatorTally[],
  countIn: (tally: EmulatorTally) => number,
) {
  const perEmulator = new Map<string, RatingCounts>()
  for (const tally of tallies) {
    const ratings = perEmulator.get(tally.emulatorId) ?? noRatings()
    addRating(ratings, tally.rank, countIn(tally))
    perEmulator.set(tally.emulatorId, ratings)
  }
  return rankByResults(
    [...perEmulator]
      .map(([emulatorId, ratings]) => ({ emulatorId, ratings }))
      .filter((result) => totalOf(result.ratings) > 0),
  )
}
