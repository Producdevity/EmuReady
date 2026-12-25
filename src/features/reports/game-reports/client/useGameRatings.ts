import { useMemo } from 'react'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { api } from '@/lib/api'

type PerformanceFacets = GameReportFacets['handheld']['performance']

/** All ratings with the number of reports, best first. */
export function useGameRatings(performance: PerformanceFacets) {
  const { data: scales } = api.performanceScales.get.useQuery(undefined, { staleTime: Infinity })

  return useMemo(() => {
    const counts = new Map(performance.map((facet) => [facet.rank, facet.count]))
    return scales
      ?.map((scale) => ({ ...scale, count: counts.get(scale.rank) ?? 0 }))
      .toSorted((a, b) => a.rank - b.rank)
  }, [performance, scales])
}

export type GameRating = NonNullable<ReturnType<typeof useGameRatings>>[number]
