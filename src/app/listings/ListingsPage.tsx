'use client'

import { Suspense } from 'react'
import { LoadingSpinner } from '@/components/ui'
import { PAGINATION } from '@/data/constants'
import storageKeys from '@/data/storageKeys'
import BookmarkButton from '@/features/bookmarks/client/components/BookmarkButton'
import {
  getBookmarkStatus,
  useBulkBookmarkStatuses,
} from '@/features/bookmarks/client/hooks/useBulkBookmarkStatuses'
import {
  type ReportListColumn,
  ReportListPage,
  useReportListState,
} from '@/features/reports/list/client'
import { api } from '@/lib/api'
import { GetListingsSchema } from '@/schemas/listing'
import { type RouterOutput } from '@/types/trpc'
import { ApprovalStatus } from '@orm'
import { useHandheldHardwareFilters } from './hooks/useHandheldHardwareFilters'

type HandheldReport = RouterOutput['listings']['get']['listings'][number]

const SORT_FIELDS = GetListingsSchema.shape.sortField.unwrap().unwrap().options

const HARDWARE_COLUMNS: ReportListColumn<HandheldReport>[] = [
  {
    key: 'device',
    label: 'Device',
    sortField: 'device',
    render: (report) =>
      report.device ? `${report.device.brand.name} ${report.device.modelName}` : 'N/A',
  },
]

function ListingsPage() {
  const state = useReportListState({
    storageKey: storageKeys.pagination.listingsPageSize,
    maxLimit: PAGINATION.PUBLIC_MAX_LIMIT_LISTINGS,
    sortFields: SORT_FIELDS,
  })
  const hardware = useHandheldHardwareFilters(state)

  const reportsQuery = api.listings.get.useQuery(
    {
      page: state.page,
      limit: state.limit,
      systemIds: state.systemIds,
      deviceIds: hardware.deviceIds,
      socIds: hardware.socIds,
      emulatorIds: state.emulatorIds,
      performanceIds: state.performanceIds,
      searchTerm: state.search || undefined,
      sortField: state.sortField,
      sortDirection: state.sortDirection,
      myListings: state.myListings || undefined,
    },
    { placeholderData: (previous) => previous },
  )
  const reports = reportsQuery.data?.listings
  const bookmarks = useBulkBookmarkStatuses(
    'listing',
    (reports ?? [])
      .filter((report) => report.status === ApprovalStatus.APPROVED)
      .map((report) => report.id),
  )

  return (
    <ReportListPage
      reportType="handheld"
      state={state}
      reports={reports}
      pagination={reportsQuery.data?.pagination}
      isPending={reportsQuery.isPending}
      isFetching={reportsQuery.isFetching}
      isError={reportsQuery.isError}
      emulatorFilter={{ limit: 100 }}
      hardwareColumns={HARDWARE_COLUMNS}
      hardwareFilters={hardware.filters}
      renderBookmark={(report) => (
        <BookmarkButton
          type="listing"
          listingId={report.id}
          status={getBookmarkStatus(bookmarks, report.id)}
        />
      )}
    />
  )
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingSpinner size="lg" />}>
      <ListingsPage />
    </Suspense>
  )
}
