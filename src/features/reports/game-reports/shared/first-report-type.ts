import { type ListingType } from '@/schemas/common'
import { type GameReportFacets } from './game-facets.schemas'

/** The kind of reports the page of a game opens with. */
export function firstReportType(facets: GameReportFacets | undefined): ListingType {
  return facets?.handheld.total === 0 && facets.pc.total > 0 ? 'pc' : 'handheld'
}
