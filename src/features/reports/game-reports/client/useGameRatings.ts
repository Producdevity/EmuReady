import { useMemo } from 'react'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { api } from '@/lib/api'

/** The ratings with their names and the number of reports. */
export function useGameRatings(counts: RatingCounts) {
  const { data: scales } = api.performanceScales.get.useQuery(undefined, { staleTime: Infinity })

  return useMemo(() => {
    const labels = new Map(scales?.map((scale) => [scale.rank, scale.label]))
    return counts.map((count, index) => ({
      rank: index + 1,
      label: labels.get(index + 1) ?? '',
      count,
    }))
  }, [counts, scales])
}
