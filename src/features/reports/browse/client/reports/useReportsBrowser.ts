import { keepPreviousData } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { z } from 'zod'
import { REPORT_KINDS } from '@/data/report-kinds'
import storageKeys from '@/data/storageKeys'
import { useAddress } from '@/features/reports/browse/client/address/useAddress'
import { useFilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { useReportFilters } from '@/features/reports/browse/client/filters/useReportFilters'
import { useFilterPanels } from '@/features/reports/browse/client/panels/useFilterPanels'
import { showResultTitle } from '@/features/reports/browse/client/results/result-title'
import { addressQuery } from '@/features/reports/browse/shared/address/address-params'
import { writeFilters } from '@/features/reports/browse/shared/address/filter-address'
import {
  firstDirection,
  readReportList,
  type ReportListAddress,
  type ReportsPerPage,
  writeReportList,
} from '@/features/reports/browse/shared/address/list-address'
import {
  REPORTS_PER_PAGE_OPTIONS,
  type ReportSort,
} from '@/features/reports/browse/shared/report-browse.schemas'
import { useColumnVisibility } from '@/hooks/useColumnVisibility'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useSearchTracking } from '@/hooks/useSearchTracking'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { Prisma } from '@orm'
import { getSameColumns, REPORT_COLUMNS } from './report-columns'

const ReportsPerPageSchema = z.literal(REPORTS_PER_PAGE_OPTIONS)

const LIMIT_KEYS: Record<ListingType, string> = {
  handheld: storageKeys.pagination.listingsPageSize,
  pc: storageKeys.pagination.pcListingsPageSize,
}

/** The state of the Handheld Reports and the PC Reports list. */
export function useReportsBrowser(type: ListingType) {
  const router = useRouter()
  const panels = useFilterPanels()
  const address = useAddress(panels.overlay)
  const [savedLimit, setSavedLimit] = useLocalStorage<ReportsPerPage>(
    LIMIT_KEYS[type],
    REPORTS_PER_PAGE_OPTIONS[0],
    ReportsPerPageSchema,
  )
  const list = readReportList(address.params, savedLimit)
  const controls = useReportFilters({
    address,
    type,
    onTypeChange: (filters) => {
      const params = new URLSearchParams()
      writeFilters(params, filters)
      const query = addressQuery(params)
      router.push(`${REPORT_KINDS[filters.type].path}${query ? `?${query}` : ''}`)
    },
  })
  const summary = useFilterSummary(controls)
  const reportsQuery = api.reportBrowse.reports.useQuery(
    { filters: controls.applied, ...list },
    { enabled: controls.isReady, placeholderData: keepPreviousData },
  )
  const sameColumns = getSameColumns(controls.filters)
  const columns = REPORT_COLUMNS[type][
    controls.myDevices.isSignedIn ? 'signedIn' : 'signedOut'
  ].filter((column) => !sameColumns.includes(column.key))
  const visibility = useColumnVisibility(columns, { storageKey: storageKeys.reportColumns[type] })

  const trackSearch = useSearchTracking(type === 'handheld' ? 'handheld_reports' : 'pc_reports')
  const { search } = controls.written
  useEffect(() => trackSearch(search), [search, trackSearch])

  function changeList(change: Partial<ReportListAddress>) {
    address.change((params) => writeReportList(params, { ...list, page: 1, ...change }))
  }

  return {
    type,
    panels,
    controls,
    summary,
    list,
    reportsQuery,
    reports: reportsQuery.data?.reports,
    pagination: reportsQuery.data?.pagination,
    columns,
    sameColumns,
    visibility,
    shownColumns: columns.filter((column) => visibility.isColumnVisible(column.key)),
    clear: () => controls.clear(),
    setPage: (page: number) => {
      changeList({ page })
      showResultTitle()
    },
    setLimit: (limit: ReportsPerPage) => {
      setSavedLimit(limit)
      changeList({ limit })
    },
    /** A second click on the same column turns the order around. */
    sortBy: (sort: ReportSort) => {
      const reversed =
        list.sortDirection === Prisma.SortOrder.asc ? Prisma.SortOrder.desc : Prisma.SortOrder.asc
      changeList({
        sort,
        sortDirection: sort === list.sort ? reversed : firstDirection(sort),
      })
    },
    setSort: (sort: ReportSort) => changeList({ sort, sortDirection: firstDirection(sort) }),
  }
}

export type ReportsBrowserState = ReturnType<typeof useReportsBrowser>
