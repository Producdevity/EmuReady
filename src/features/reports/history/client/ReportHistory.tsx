'use client'

import { Search } from 'lucide-react'
import { useState } from 'react'
import { ReportListRow } from '@/components/listings/ReportListRow'
import {
  Badge,
  EmptyState,
  Input,
  List,
  ListSkeleton,
  LoadError,
  Pagination,
  SegmentedTabs,
  Select,
  type SelectChoice,
} from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import useDebouncedValue from '@/hooks/useDebouncedValue'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { getApprovalStatusVariant } from '@/utils/badge-colors'
import { ApprovalStatus } from '@orm'

const STATUS_LABELS: Record<ApprovalStatus, string> = {
  [ApprovalStatus.APPROVED]: 'Approved',
  [ApprovalStatus.PENDING]: 'Waiting',
  [ApprovalStatus.REJECTED]: 'Rejected',
}

const STATUS_OPTIONS: SelectChoice<ApprovalStatus | ''>[] = [
  { value: '', label: 'Status: All' },
  ...Object.values(ApprovalStatus).map((value) => ({ value, label: STATUS_LABELS[value] })),
]

/** The reports of the signed-in user, whatever their status. */
export function ReportHistory() {
  const [kind, setKind] = useState<ListingType>('handheld')
  const [status, setStatus] = useState<ApprovalStatus>()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebouncedValue(search, 300)
  const counts = api.reportHistory.counts.useQuery().data
  const history = api.reportHistory.get.useQuery(
    { kind, status, search: debouncedSearch, page, limit: 20 },
    { placeholderData: (previous) => previous },
  )
  if (!history.isFetching && !history.error && history.data?.pagination.page === page) {
    const lastPage = Math.max(1, history.data.pagination.pages)
    if (page > lastPage) setPage(lastPage)
  }

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
        <SegmentedTabs
          tabs={[
            { id: 'handheld', label: 'Handheld', count: counts?.handheld },
            { id: 'pc', label: 'PC', count: counts?.pc },
          ]}
          activeTab={kind}
          onTabChange={(value) => {
            setKind(value)
            setPage(1)
          }}
        />
        <Input
          type="search"
          aria-label="Search titles"
          placeholder="Search titles"
          leftIcon={<Search aria-hidden className="size-4.5" />}
          maxLength={100}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(1)
          }}
        />
      </div>
      <div className="my-3 w-44">
        <Select
          label="Status"
          hideLabel
          size="sm"
          options={STATUS_OPTIONS}
          value={status ?? ''}
          onChange={(value) => {
            setStatus(value || undefined)
            setPage(1)
          }}
        />
      </div>

      {history.isPending ? (
        <ListSkeleton rows={6} />
      ) : history.error ? (
        <LoadError title="Your reports could not be loaded" onRetry={() => history.refetch()} />
      ) : history.data.items.length === 0 ? (
        <EmptyState title={status || search ? 'No reports found' : 'No reports yet'} />
      ) : (
        <div aria-busy={history.isFetching}>
          <List>
            {history.data.items.map((report) => (
              <ReportListRow
                key={report.id}
                // Nobody can open the page of a rejected report, not even its author.
                href={
                  report.status === ApprovalStatus.REJECTED
                    ? undefined
                    : reportHref(kind, report.id)
                }
                game={report.game}
                detail={`${report.hardwareLabel}, ${report.emulatorName}`}
                performance={report.performance}
                status={
                  <Badge variant={getApprovalStatusVariant(report.status)}>
                    {STATUS_LABELS[report.status]}
                  </Badge>
                }
              />
            ))}
          </List>
        </div>
      )}

      {history.data && !history.error && search === debouncedSearch && (
        <Pagination
          page={history.data.pagination.page}
          totalPages={history.data.pagination.pages}
          totalItems={history.data.pagination.total}
          itemsPerPage={history.data.pagination.limit}
          onPageChange={setPage}
        />
      )}
    </>
  )
}
