import { keepPreviousData } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import * as z from 'zod'
import { REPORT_KINDS } from '@/data/report-kinds'
import storageKeys from '@/data/storageKeys'
import { useAddress } from '@/features/reports/browse/client/address/useAddress'
import { useFilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { useReportFilters } from '@/features/reports/browse/client/filters/useReportFilters'
import {
  getPageLoadTime,
  useFirstPage,
} from '@/features/reports/browse/client/first-page/useFirstPage'
import { useFilterPanels } from '@/features/reports/browse/client/panels/useFilterPanels'
import { showResultTitle } from '@/features/reports/browse/client/results/result-title'
import { writeFilters } from '@/features/reports/browse/shared/address/filter-address'
import {
  firstDirection,
  readReportList,
  type ReportListAddress,
  type ReportsPerPage,
  writeReportList,
} from '@/features/reports/browse/shared/address/list-address'
import {
  type FirstReportsPage,
  getReportsInput,
} from '@/features/reports/browse/shared/list-inputs'
import {
  REPORTS_PER_PAGE_OPTIONS,
  type ReportSort,
} from '@/features/reports/browse/shared/report-browse.schemas'
import { addressQuery } from '@/features/reports/shared/address-params'
import { useColumnVisibility } from '@/hooks/useColumnVisibility'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useSearchTracking } from '@/hooks/useSearchTracking'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { type SortDirection } from '@/types/api'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { getColumns, getSameColumns, type ReportListViewer } from './report-columns'

const ReportsPerPageSchema = z.literal(REPORTS_PER_PAGE_OPTIONS)

const LIMIT_KEYS: Record<ListingType, string> = {
  handheld: storageKeys.pagination.listingsPageSize,
  pc: storageKeys.pagination.pcListingsPageSize,
}

/** The state of the Handheld Reports and the PC Reports list. */
export function useReportsBrowser(type: ListingType, firstPage: Promise<FirstReportsPage | null>) {
  const first = useFirstPage(firstPage)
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
    hasServerRows: first.shownPage !== null,
    onTypeChange: (filters) => {
      const params = new URLSearchParams()
      writeFilters(params, filters)
      const query = addressQuery(params)
      router.push(`${REPORT_KINDS[filters.type].path}${query ? `?${query}` : ''}`)
    },
  })
  const summary = useFilterSummary(controls)
  const input = getReportsInput(controls.applied, list)
  const sentData = controls.keepsServerRows && first.answers(input) ? first.page?.data : undefined
  const reportsQuery = api.reportBrowse.reports.useQuery(input, {
    enabled: controls.isReady,
    placeholderData: keepPreviousData,
    initialData: sentData,
    initialDataUpdatedAt: getPageLoadTime,
  })
  const data = reportsQuery.data ?? sentData ?? first.shownPage?.data
  const sameColumns = getSameColumns(controls.filters)
  const viewer = useListViewer(controls.myDevices.isSignedIn)
  const allColumns = getColumns(type, viewer)
  const columns = allColumns.filter((column) => !sameColumns.includes(column.key))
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
    reports: data?.reports,
    pagination: data?.pagination,
    viewer,
    allColumns,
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
      const reversed = list.sortDirection === 'asc' ? 'desc' : 'asc'
      changeList({
        sort,
        sortDirection: sort === list.sort ? reversed : firstDirection(sort),
      })
    },
    setSort: (sort: ReportSort, sortDirection: SortDirection) =>
      changeList({ sort, sortDirection }),
  }
}

function useListViewer(isSignedIn: boolean): ReportListViewer {
  const { data: user } = api.users.me.useQuery(undefined, { enabled: isSignedIn })
  if (!isSignedIn) return 'signedOut'
  return hasPermission(user?.permissions, PERMISSIONS.EDIT_ANY_LISTING) ? 'editor' : 'signedIn'
}

export type ReportsBrowserState = ReturnType<typeof useReportsBrowser>
