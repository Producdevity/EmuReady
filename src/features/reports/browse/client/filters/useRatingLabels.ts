import { type FirstGamesPage } from '@/features/reports/browse/shared/list-inputs'
import { api } from '@/lib/api'

/** The names of the ratings by rank, empty until they are loaded. */
export function useRatingLabels(
  sentScales?: FirstGamesPage['scales'],
): ReadonlyMap<number, string> {
  const scalesQuery = api.performanceScales.get.useQuery(undefined, { initialData: sentScales })
  return new Map(scalesQuery.data?.map((scale) => [scale.rank, scale.label]))
}
