import { useMemo } from 'react'
import { readOldRatingIds } from '@/features/reports/browse/shared/address/filter-address'
import { api } from '@/lib/api'

/** The lowest rating of an older address that lists every rating by its ID. */
export function useOldRatings(params: URLSearchParams) {
  const ids = useMemo(() => readOldRatingIds(params), [params])
  const scalesQuery = api.performanceScales.get.useQuery(undefined, { enabled: ids.length > 0 })
  const ranks = (scalesQuery.data ?? []).flatMap((scale) =>
    ids.includes(scale.id) ? [scale.rank] : [],
  )

  return {
    isPending: ids.length > 0 && scalesQuery.isPending,
    minRating: ranks.length > 0 ? Math.max(...ranks) : null,
  }
}
