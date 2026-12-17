'use client'

import { Suspense } from 'react'
import { LoadingSpinner } from '@/components/ui'
import { PAGINATION } from '@/data/constants'
import { PC_OS_LABELS } from '@/data/pc-os'
import storageKeys from '@/data/storageKeys'
import BookmarkButton from '@/features/bookmarks/client/components/BookmarkButton'
import {
  getBookmarkStatus,
  useBulkBookmarkStatuses,
} from '@/features/bookmarks/client/hooks/useBulkBookmarkStatuses'
import { getCpuLabel } from '@/features/hardware/cpu/shared/cpu-format'
import { getGpuLabel } from '@/features/hardware/gpu/shared/gpu-format'
import {
  type ReportListColumn,
  ReportListPage,
  useReportListState,
} from '@/features/reports/list/client'
import { api } from '@/lib/api'
import { GetPcListingsSchema } from '@/schemas/pcListing'
import { type RouterOutput } from '@/types/trpc'
import { ApprovalStatus } from '@orm'
import { usePcHardwareFilters } from './hooks/usePcHardwareFilters'

type PcReport = RouterOutput['pcListings']['get']['pcListings'][number]

const SORT_FIELDS = GetPcListingsSchema.shape.sortField.unwrap().options

const HIDDEN_SYSTEM_KEYS = ['microsoft_windows']

const HARDWARE_COLUMNS: ReportListColumn<PcReport>[] = [
  {
    key: 'cpu',
    label: 'CPU',
    sortField: 'cpu',
    render: (report) => (report.cpu ? getCpuLabel(report.cpu) : 'N/A'),
  },
  {
    key: 'gpu',
    label: 'GPU',
    sortField: 'gpu',
    render: (report) => (report.gpu ? getGpuLabel(report.gpu) : 'Integrated'),
  },
  {
    key: 'memory',
    label: 'Memory',
    sortField: 'memorySize',
    render: (report) => `${report.memorySize}GB`,
  },
  {
    key: 'os',
    label: 'OS',
    defaultVisible: false,
    render: (report) => PC_OS_LABELS[report.os],
  },
]

function PcListingsPage() {
  const state = useReportListState({
    storageKey: storageKeys.pagination.pcListingsPageSize,
    maxLimit: PAGINATION.PUBLIC_MAX_LIMIT_PC_LISTINGS,
    sortFields: SORT_FIELDS,
  })
  const hardware = usePcHardwareFilters(state)

  const reportsQuery = api.pcListings.get.useQuery(
    {
      page: state.page,
      limit: state.limit,
      systemIds: state.systemIds,
      cpuIds: hardware.cpuIds,
      gpuIds: hardware.gpuIds,
      osFilter: hardware.osFilter,
      memoryMin: hardware.memoryMin,
      memoryMax: hardware.memoryMax,
      emulatorIds: state.emulatorIds,
      performanceIds: state.performanceIds,
      searchTerm: state.search || undefined,
      sortField: state.sortField ?? undefined,
      sortDirection: state.sortDirection,
      myListings: state.myListings || undefined,
    },
    { placeholderData: (previous) => previous },
  )
  const reports = reportsQuery.data?.pcListings
  const bookmarks = useBulkBookmarkStatuses(
    'pcListing',
    (reports ?? [])
      .filter((report) => report.status === ApprovalStatus.APPROVED)
      .map((report) => report.id),
  )

  return (
    <ReportListPage
      reportType="pc"
      state={state}
      reports={reports}
      pagination={reportsQuery.data?.pagination}
      isPending={reportsQuery.isPending}
      isFetching={reportsQuery.isFetching}
      isError={reportsQuery.isError}
      emulatorFilter={{ limit: 100, hasPcReports: true }}
      hiddenSystemKeys={HIDDEN_SYSTEM_KEYS}
      hardwareColumns={HARDWARE_COLUMNS}
      hardwareFilters={hardware.filters}
      renderBookmark={(report) => (
        <BookmarkButton
          type="pcListing"
          pcListingId={report.id}
          status={getBookmarkStatus(bookmarks, report.id)}
        />
      )}
    />
  )
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingSpinner size="lg" />}>
      <PcListingsPage />
    </Suspense>
  )
}
