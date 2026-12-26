import { keepPreviousData } from '@tanstack/react-query'
import { useEffect } from 'react'
import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { type Address } from '@/features/reports/browse/client/address/useAddress'
import { useFilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import {
  type StartsWithMine,
  useReportFilters,
} from '@/features/reports/browse/client/filters/useReportFilters'
import { type FilterPanels } from '@/features/reports/browse/client/panels/useFilterPanels'
import { showResultTitle } from '@/features/reports/browse/client/results/result-title'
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
import { type ReportFilters } from '@/features/reports/browse/shared/report-filters.schemas'
import { useColumnVisibility } from '@/hooks/useColumnVisibility'
import { useExistingPage } from '@/hooks/useExistingPage'
import { getPageLoadTime, type useFirstPage } from '@/hooks/useFirstPage'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useSearchTracking } from '@/hooks/useSearchTracking'
import { useViewer } from '@/hooks/useViewer'
import { api } from '@/lib/api'
import { SENT_ALONE } from '@/lib/request-context'
import { type ListingType } from '@/schemas/common'
import { type SortDirection } from '@/types/api'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import {
  getColumns,
  getSameColumns,
  type ReportListViewer,
  withoutSameColumns,
} from './report-columns'

const ReportsPerPageSchema = z.literal(REPORTS_PER_PAGE_OPTIONS)

const LIMIT_KEYS: Record<ListingType, string> = {
  handheld: storageKeys.pagination.listingsPageSize,
  pc: storageKeys.pagination.pcListingsPageSize,
}

interface Options {
  type: ListingType
  /** Limits the list to one game. */
  gameId?: string
  address: Address
  panels: FilterPanels
  /** Rows that the server sent with the page. */
  first?: ReturnType<typeof useFirstPage<FirstReportsPage>>
  startsWithMine?: StartsWithMine
  onTypeChange: (filters: ReportFilters) => void
}

/** The state of a list of reports: the filters, the columns, the order and the rows. */
export function useReportList(options: Options) {
  const { type, gameId, address, panels, first } = options
  const [savedLimit, setSavedLimit] = useLocalStorage<ReportsPerPage>(
    LIMIT_KEYS[type],
    REPORTS_PER_PAGE_OPTIONS[0],
    ReportsPerPageSchema,
  )
  const list = readReportList(address.params, savedLimit)
  const controls = useReportFilters({
    address,
    type,
    gameId,
    hasServerRows: Boolean(first?.shownPage),
    startsWithMine: options.startsWithMine,
    onTypeChange: options.onTypeChange,
  })
  const summary = useFilterSummary(controls)
  const input = getReportsInput(controls.applied, list)
  const sentData = controls.keepsServerRows && first?.answers(input) ? first.page?.data : undefined
  const reportsQuery = api.reportBrowse.reports.useQuery(input, {
    enabled: controls.isReady,
    placeholderData: keepPreviousData,
    initialData: sentData,
    initialDataUpdatedAt: getPageLoadTime,
    trpc: SENT_ALONE,
  })
  const data = reportsQuery.data ?? sentData ?? first?.shownPage?.data
  const sameColumns = getSameColumns({ ...controls.filters, gameId })
  const viewer = useListViewer(controls.myDevices.isSignedIn)
  const allColumns = getColumns(type, viewer)
  const columns = withoutSameColumns(allColumns, sameColumns)
  const visibility = useColumnVisibility(columns, { storageKey: storageKeys.reportColumns[type] })

  const trackSearch = useSearchTracking(type === 'handheld' ? 'handheld_reports' : 'pc_reports')
  const { search } = controls.written
  useEffect(() => trackSearch(search), [search, trackSearch])

  useExistingPage({
    page: list.page,
    pageCount: reportsQuery.isPlaceholderData ? undefined : data?.pagination.pages,
    onPageChange: (page) =>
      address.change((params) => writeReportList(params, { ...list, page }), { replace: true }),
  })

  function changeList(change: Partial<ReportListAddress>) {
    address.change((params) => writeReportList(params, { ...list, page: 1, ...change }))
  }

  return {
    type,
    gameId,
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
  const viewer = useViewer()
  if (!isSignedIn) return 'signedOut'
  return hasPermission(viewer?.permissions, PERMISSIONS.EDIT_ANY_LISTING) ? 'editor' : 'signedIn'
}

export type ReportListState = ReturnType<typeof useReportList>
