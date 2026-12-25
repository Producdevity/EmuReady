import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { type GameReportType } from './useGameReportsState'

/** The type in the address, or the one that has reports. */
export function gameReportType(
  chosen: GameReportType | null,
  facets: GameReportFacets | undefined,
): GameReportType {
  if (chosen) return chosen
  return facets?.handheld.total === 0 && facets.pc.total > 0 ? 'pc' : 'handheld'
}
