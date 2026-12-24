import { api } from '@/lib/api'

/** The names of the ratings by rank, empty until they are loaded. */
export function useRatingLabels(): ReadonlyMap<number, string> {
  const scalesQuery = api.performanceScales.get.useQuery()
  return new Map(scalesQuery.data?.map((scale) => [scale.rank, scale.label]))
}
