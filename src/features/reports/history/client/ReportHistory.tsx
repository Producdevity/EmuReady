'use client'

import { Search } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode } from 'react'
import { ReportListRow } from '@/components/listings/ReportListRow'
import {
  Badge,
  Button,
  EmptyState,
  Input,
  List,
  ListSkeleton,
  LoadError,
  LocalizedDate,
  Pagination,
  SegmentedTabs,
} from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { useExistingPage } from '@/hooks/useExistingPage'
import { useUrlParams } from '@/hooks/useUrlParams'
import { useUrlSearch } from '@/hooks/useUrlSearch'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { getPageParam, setPageParam, setUrlParam } from '@/utils/url-params'
import { ApprovalStatus } from '@orm'

const STATUS_FILTERS = [
  { status: undefined, label: 'All' },
  { status: ApprovalStatus.APPROVED, label: 'Approved' },
  { status: ApprovalStatus.PENDING, label: 'Waiting for review' },
  { status: ApprovalStatus.REJECTED, label: 'Rejected' },
]

interface Props {
  renderEdit: (report: { type: ListingType; id: string }) => ReactNode
}

/** The reports of the signed-in user, whatever their status. */
export function ReportHistory(props: Props) {
  const urlParams = useUrlParams()
  const { params, changeParams } = urlParams
  const [searchText, setSearchText, search] = useUrlSearch(urlParams)
  const kind: ListingType = params.get('kind') === 'pc' ? 'pc' : 'handheld'
  const { status } =
    STATUS_FILTERS.find((filter) => filter.status === params.get('status')) ?? STATUS_FILTERS[0]
  const page = getPageParam(params)

  const counts = api.reportHistory.counts.useQuery().data
  const history = api.reportHistory.get.useQuery(
    { kind, status, search, page, limit: 10 },
    { placeholderData: (previous) => previous },
  )

  function setFilter(name: 'kind' | 'status', value: string | null) {
    changeParams((next) => {
      setUrlParam(next, name, value)
      setPageParam(next, 1)
    })
  }

  const setPage = (next: number) => changeParams((nextParams) => setPageParam(nextParams, next))
  useExistingPage({
    page,
    pageCount: history.isPlaceholderData ? undefined : history.data?.pagination.pages,
    onPageChange: setPage,
  })

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
        <SegmentedTabs
          tabs={[
            { id: 'handheld', label: 'Handheld', count: counts?.handheld.total },
            { id: 'pc', label: 'PC', count: counts?.pc.total },
          ]}
          activeTab={kind}
          onTabChange={(value) => setFilter('kind', value === 'pc' ? value : null)}
        />
        <Input
          type="search"
          aria-label="Search titles"
          placeholder="Search titles"
          leftIcon={<Search aria-hidden className="size-4.5" />}
          maxLength={100}
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
      </div>
      <fieldset
        aria-label="Status"
        className="-mx-(--page-side) flex min-w-0 scrollbar-hide gap-2.5 overflow-x-auto px-(--page-side) py-3 desk:mx-0 desk:px-0"
      >
        {STATUS_FILTERS.map((filter) => {
          const count = filter.status
            ? counts?.[kind].byStatus[filter.status]
            : counts?.[kind].total
          return (
            <Button
              key={filter.label}
              variant="secondary"
              size="sm"
              aria-pressed={status === filter.status}
              onClick={() => setFilter('status', filter.status ?? null)}
            >
              {filter.label}{' '}
              <span className="font-medium text-soft tabular-nums">
                {count?.toLocaleString('en')}
              </span>
            </Button>
          )
        })}
      </fieldset>

      {history.isPending ? (
        <ListSkeleton rows={6} hasCovers />
      ) : history.error ? (
        <LoadError
          title="Your reports could not be loaded"
          error={history.error}
          onRetry={() => history.refetch()}
        />
      ) : history.data.items.length === 0 ? (
        status || search ? (
          <EmptyState title="No reports found" />
        ) : (
          <EmptyState title={`No ${REPORT_KINDS[kind].label}s yet`}>
            <Button asChild variant="secondary">
              <Link
                href={`${REPORT_KINDS[kind].path}/new`}
              >{`Add a ${REPORT_KINDS[kind].label}`}</Link>
            </Button>
          </EmptyState>
        )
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
                detail={`${report.game.system.name}, ${report.hardwareLabel}, ${report.emulatorName}`}
                hasMetaOnPhones
                meta={<LocalizedDate date={report.createdAt} format="shortDate" />}
                performance={
                  report.status === ApprovalStatus.APPROVED ? report.performance : undefined
                }
                note={
                  report.status === ApprovalStatus.REJECTED && (
                    <span className="text-danger">
                      {report.rejectionReason ? `Rejected: ${report.rejectionReason}` : 'Rejected'}
                    </span>
                  )
                }
                actions={
                  report.status === ApprovalStatus.PENDING ? (
                    <>
                      <Badge variant="warning">Waiting for review</Badge>
                      {props.renderEdit({ type: kind, id: report.id })}
                    </>
                  ) : (
                    report.status === ApprovalStatus.REJECTED && (
                      <Button asChild variant="secondary" size="sm">
                        <Link href={`${REPORT_KINDS[kind].path}/new?gameId=${report.game.id}`}>
                          Add a corrected report
                        </Link>
                      </Button>
                    )
                  )
                }
              />
            ))}
          </List>
        </div>
      )}

      {history.data && !history.error && searchText.trim() === search && (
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
