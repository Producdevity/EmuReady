import { type ReactNode } from 'react'
import { EmptyState, ListSkeleton, Pagination } from '@/components/ui'
import { useExistingPage } from '@/hooks/useExistingPage'
import { cn } from '@/lib/utils'
import { type AdminListQuery, type AdminPagination } from './admin-list.types'
import { AdminErrorState } from './AdminErrorState'

interface Props<TRow> {
  rows: readonly TRow[] | undefined
  query: AdminListQuery
  pagination?: AdminPagination
  onPageChange?: (page: number) => void
  empty: { title: string; detail?: string }
  skeletonRows?: number
  children: (rows: readonly TRow[]) => ReactNode
}

/** The loading, error and empty states of a list, and its pages. */
export function AdminListView<TRow>(props: Props<TRow>) {
  const { rows, query, pagination, onPageChange } = props

  useExistingPage({
    page: pagination?.page ?? 1,
    pageCount: query.isPlaceholderData ? undefined : pagination?.pages,
    onPageChange: (page) => onPageChange?.(page),
  })

  return (
    <>
      {query.error && !rows ? (
        <AdminErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !rows ? (
        <ListSkeleton rows={props.skeletonRows ?? 5} />
      ) : rows.length === 0 ? (
        <EmptyState title={props.empty.title} detail={props.empty.detail} />
      ) : (
        <div
          aria-busy={query.isFetching}
          className={cn('transition-opacity', query.isPlaceholderData && 'opacity-60')}
        >
          {props.children(rows)}
        </div>
      )}
      {pagination && onPageChange && pagination.total > 0 && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.pages}
          totalItems={pagination.total}
          itemsPerPage={pagination.limit}
          onPageChange={onPageChange}
        />
      )}
    </>
  )
}
