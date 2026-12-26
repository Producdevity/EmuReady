import { useAddress } from '@/features/reports/browse/client/address/useAddress'
import { type StartsWithMine } from '@/features/reports/browse/client/filters/useReportFilters'
import { useFilterPanels } from '@/features/reports/browse/client/panels/useFilterPanels'
import { writeFilters } from '@/features/reports/browse/shared/address/filter-address'
import { readGameReportType } from '@/features/reports/browse/shared/address/list-address'
import { type FirstReportsPage } from '@/features/reports/browse/shared/list-inputs'
import { type useFirstPage } from '@/hooks/useFirstPage'
import { type ListingType } from '@/schemas/common'
import { useReportList } from './useReportList'

interface Options {
  gameId: string
  /** The kind of reports to show when the address names none. */
  defaultType: ListingType
  startsWithMine: StartsWithMine
  /** Rows that the server sent with the page. */
  first?: ReturnType<typeof useFirstPage<FirstReportsPage>>
}

/** The state of the reports of one game. The address of its page keeps the kind of reports. */
export function useGameReportsBrowser(options: Options) {
  const panels = useFilterPanels()
  const address = useAddress(panels.overlay)

  return useReportList({
    type: readGameReportType(address.params) ?? options.defaultType,
    gameId: options.gameId,
    address,
    panels,
    first: options.first,
    startsWithMine: options.startsWithMine,
    onTypeChange: (filters) =>
      address.change((params) => {
        writeFilters(params, filters)
        params.set('reports', filters.type)
        params.delete('page')
        params.delete('sort')
        params.delete('sortDirection')
      }),
  })
}
