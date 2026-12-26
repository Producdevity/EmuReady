import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'

/** How many reports of each kind a game has, and the kind to show first. */
export function useGameFacets(gameId: string) {
  const query = api.gameReports.facets.useQuery({ gameId })
  const facets = query.data
  const defaultType: ListingType =
    facets?.handheld.total === 0 && facets.pc.total > 0 ? 'pc' : 'handheld'

  return { query, facets, defaultType }
}
