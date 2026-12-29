import { type ListingType } from '@/schemas/common'
import { type GameReportFacets } from './game-facets.schemas'

export function firstReportType(facets: GameReportFacets | undefined): ListingType {
  return facets?.handheld.total === 0 && facets.pc.total > 0 ? 'pc' : 'handheld'
}
