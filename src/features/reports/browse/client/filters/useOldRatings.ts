import { useMemo } from 'react'
import { RATING_COUNT } from '@/data/ratings'
import { readOldRatingIds } from '@/features/reports/browse/shared/address/filter-address'
import { api } from '@/lib/api'

/** The ranks of an older address, which lists its ratings by ID. */
export function useOldRatings(params: URLSearchParams) {
  const ids = useMemo(() => readOldRatingIds(params), [params])
  const { data: scales, isPending } = api.performanceScales.get.useQuery(undefined, {
    enabled: ids.length > 0,
  })
  const ratings = useMemo(() => {
    const ranks = scales?.filter(({ id }) => ids.includes(id)).map(({ rank }) => rank) ?? []
    if (ranks.length === 0) return null
    return ranks.length < RATING_COUNT ? ranks.toSorted((a, b) => a - b) : []
  }, [ids, scales])

  return { isPending: ids.length > 0 && isPending, ratings }
}
