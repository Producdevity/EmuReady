import { useRouter } from 'next/navigation'
import { REPORT_KINDS } from '@/data/report-kinds'
import { useAddress } from '@/features/reports/browse/client/address/useAddress'
import { useFirstPage } from '@/features/reports/browse/client/first-page/useFirstPage'
import { useFilterPanels } from '@/features/reports/browse/client/panels/useFilterPanels'
import { writeFilters } from '@/features/reports/browse/shared/address/filter-address'
import { type FirstReportsPage } from '@/features/reports/browse/shared/list-inputs'
import { addressQuery } from '@/features/reports/shared/address-params'
import { type ListingType } from '@/schemas/common'
import { useReportList } from './useReportList'

/** The state of the Handheld Reports and the PC Reports list. */
export function useReportsBrowser(type: ListingType, firstPage: Promise<FirstReportsPage | null>) {
  const first = useFirstPage(firstPage)
  const router = useRouter()
  const panels = useFilterPanels()
  const address = useAddress(panels.overlay)

  return useReportList({
    type,
    address,
    panels,
    first,
    onTypeChange: (filters) => {
      const params = new URLSearchParams()
      writeFilters(params, filters)
      const query = addressQuery(params)
      router.push(`${REPORT_KINDS[filters.type].path}${query ? `?${query}` : ''}`)
    },
  })
}
