import { useMemo } from 'react'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { verdictRank } from '@/features/reports/shared/verdict-rank'
import { api } from '@/lib/api'

type PerformanceFacets = GameReportFacets['handheld']['performance']

/** All ratings with the number of reports, best first, and the one that most reports give. */
export function useGameRatings(performance: PerformanceFacets) {
  const { data: scales } = api.performanceScales.get.useQuery({}, { staleTime: Infinity })

  return useMemo(() => {
    const counts = new Map(performance.map((facet) => [facet.rank, facet.count]))
    const verdict = verdictRank(counts)
    return {
      ratings: scales
        ?.map((scale) => ({ ...scale, count: counts.get(scale.rank) ?? 0 }))
        .toSorted((a, b) => a.rank - b.rank),
      verdict: performance.find((facet) => facet.rank === verdict),
    }
  }, [performance, scales])
}

export type GameRating = NonNullable<ReturnType<typeof useGameRatings>['ratings']>[number]
