import { type ReactNode } from 'react'
import { AdminErrorState } from '@/components/admin'
import { EmptyState, ListSkeleton } from '@/components/ui'
import { cn } from '@/lib/utils'
import getErrorMessage from '@/utils/getErrorMessage'
import { type UsageLevel } from './usage-row.styles'
import { UsageLimitRow } from './UsageLimitRow'

interface Props<TItem> {
  labelledBy: string
  columnLabel: string
  noun: string
  level: UsageLevel
  query: {
    data: { items: TItem[]; total: number } | undefined
    isError: boolean
    error: unknown
    refetch: () => unknown
    isFetching: boolean
    isPlaceholderData: boolean
  }
  emptyTitle: string
  hasSearch?: boolean
  canShowMore: boolean
  onShowMore: () => void
  renderRow: (item: TItem) => ReactNode
}

export function UsageList<TItem>(props: Props<TItem>) {
  const { data, isPlaceholderData } = props.query

  if (!data || (isPlaceholderData && data.items.length === 0)) {
    return props.query.isError ? (
      <AdminErrorState
        title="The API usage could not be loaded"
        message={getErrorMessage(props.query.error)}
        onRetry={() => void props.query.refetch()}
      />
    ) : (
      <ListSkeleton rows={6} />
    )
  }

  if (data.items.length === 0) {
    return props.hasSearch ? (
      <EmptyState title="No endpoints found" detail="Try another word." />
    ) : (
      <EmptyState title={props.emptyTitle} />
    )
  }

  return (
    <div className="overflow-hidden rounded-card bg-card-face shadow-raised">
      <table
        aria-labelledby={props.labelledBy}
        aria-busy={isPlaceholderData}
        className={cn('w-full transition-opacity', isPlaceholderData && 'opacity-60')}
      >
        <thead>
          <tr className="text-sm text-soft">
            <th scope="col" className="py-3 pr-3 pl-4 text-left font-normal desk:pl-5">
              {props.columnLabel}
            </th>
            <th scope="col" className="px-3 py-3 text-right font-normal">
              Calls
            </th>
            <th
              scope="col"
              className="py-3 pr-4 pl-3 text-right font-normal max-sm:hidden desk:pr-5"
            >
              Last call
            </th>
          </tr>
        </thead>
        <tbody>
          {data.items.map(props.renderRow)}
          {data.total > data.items.length ? (
            <UsageLimitRow
              level={props.level}
              noun={props.noun}
              shown={data.items.length}
              total={data.total}
              canShowMore={props.canShowMore}
              isLoading={props.query.isFetching}
              onShowMore={props.onShowMore}
            />
          ) : null}
        </tbody>
      </table>
    </div>
  )
}
