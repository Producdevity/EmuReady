import { type ReactNode } from 'react'
import { AdminTableContainer, AdminTableNoResults } from '@/components/admin'
import { LoadingSpinner } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type UsageLevel } from './usage-row.styles'
import { UsageLimitRow } from './UsageLimitRow'

const HEADER_CLASS_NAME =
  'px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-300'

interface Props<TItem> {
  labelledBy: string
  columnLabel: string
  noun: string
  level: UsageLevel
  query: {
    data: { items: TItem[]; total: number } | undefined
    isError: boolean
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

  return (
    <AdminTableContainer>
      {!data || (isPlaceholderData && data.items.length === 0) ? (
        props.query.isError ? (
          <p className="p-6 text-sm text-red-600 dark:text-red-400">
            Couldn&apos;t load the API usage.
          </p>
        ) : (
          <div className="flex justify-center py-12">
            <LoadingSpinner text="Loading API usage..." />
          </div>
        )
      ) : data.items.length === 0 ? (
        <AdminTableNoResults
          hasQuery={props.hasSearch ?? false}
          title={props.emptyTitle}
          queryTitle="No endpoints match your search."
        />
      ) : (
        <table
          aria-labelledby={props.labelledBy}
          aria-busy={isPlaceholderData}
          className={cn(
            'min-w-full divide-y divide-gray-200 dark:divide-gray-700',
            isPlaceholderData && 'opacity-50',
          )}
        >
          <thead className="bg-gray-50 dark:bg-gray-700/60">
            <tr>
              <th scope="col" className={`${HEADER_CLASS_NAME} text-left`}>
                {props.columnLabel}
              </th>
              <th scope="col" className={`${HEADER_CLASS_NAME} text-right`}>
                Calls
              </th>
              <th scope="col" className={`${HEADER_CLASS_NAME} text-right`}>
                Last call
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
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
      )}
    </AdminTableContainer>
  )
}
