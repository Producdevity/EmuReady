import { type z } from 'zod'
import { type PerformanceScalesOutputSchema } from '@/schemas/performanceScale'
import { type GameListAddress, type ReportListAddress } from './address/list-address'
import { type BrowseReportsSchema } from './browse-reports.schemas'
import { hasHardware, hidesGamesWithoutReports } from './filter-edits'
import {
  type BrowseGamesInputSchema,
  type BrowseGamesSchema,
  type BrowseReportsInputSchema,
  GAMES_PER_PAGE,
} from './report-browse.schemas'
import { type ReportFilters } from './report-filters.schemas'

/** What the games list asks for. The server asks the same for the rows it sends with the page. */
export function getGamesInput(
  filters: ReportFilters,
  list: GameListAddress,
  ownHardwareIds: string[],
) {
  return {
    filters,
    ...list,
    scope: hidesGamesWithoutReports(filters) ? 'withReports' : list.scope,
    limit: GAMES_PER_PAGE,
    ownHardwareIds: hasHardware(filters) ? [] : ownHardwareIds,
  } satisfies z.input<typeof BrowseGamesInputSchema>
}

/** What the lists of reports ask for. */
export function getReportsInput(filters: ReportFilters, list: ReportListAddress) {
  return { filters, ...list } satisfies z.input<typeof BrowseReportsInputSchema>
}

/** Rows that the server sends with a page, and the question they answer. */
export interface FirstGamesPage {
  input: ReturnType<typeof getGamesInput>
  data: z.output<typeof BrowseGamesSchema>
  scales: z.output<typeof PerformanceScalesOutputSchema>
}

export interface FirstReportsPage {
  input: ReturnType<typeof getReportsInput>
  data: z.output<typeof BrowseReportsSchema>
}
