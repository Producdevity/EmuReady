import { type ReactNode } from 'react'
import {
  AdminErrorState,
  type AdminListQuery,
  AdminPage,
  type AdminPageProps,
  type AdminPagination,
  AdminToolbar,
} from '@/components/admin'
import {
  Button,
  EmptyState,
  FilterSelect,
  List,
  ListSkeleton,
  Pagination,
  type SelectChoice,
} from '@/components/ui'
import { type UseAdminTableReturn, useSortSelect } from '@/hooks/admin'
import { useExistingPage } from '@/hooks/useExistingPage'
import { cn } from '@/lib/utils'
import { type LogEntry } from './log.types'
import { LogRow } from './LogRow'

interface Props<TSortField extends string> extends Pick<
  AdminPageProps,
  'title' | 'actions' | 'facts'
> {
  table: UseAdminTableReturn<TSortField>
  sortFields: readonly TSortField[]
  sortOptions: SelectChoice<string>[]
  searchLabel: string
  filters: ReactNode
  hasFilter: boolean
  onClearFilters: () => void
  entries: LogEntry[] | undefined
  query: AdminListQuery
  pagination: AdminPagination | undefined
}

export function LogPage<TSortField extends string>(props: Props<TSortField>) {
  const { table, entries, query, pagination } = props
  const sort = useSortSelect(table, props.sortFields)
  const isFiltered = props.hasFilter || Boolean(table.debouncedSearch)

  useExistingPage({
    page: pagination?.page ?? 1,
    pageCount: query.isPlaceholderData ? undefined : pagination?.pages,
    onPageChange: (page) => table.setPage(page),
  })

  return (
    <AdminPage title={props.title} actions={props.actions} facts={props.facts}>
      <AdminToolbar
        search={{ value: table.search, onChange: table.setSearch, label: props.searchLabel }}
      >
        {props.filters}
        <FilterSelect label="Sort" options={props.sortOptions} {...sort} />
        {isFiltered && (
          <Button
            variant="ghost"
            onClick={() => {
              table.resetFilters()
              props.onClearFilters()
            }}
          >
            Clear filters
          </Button>
        )}
      </AdminToolbar>
      {query.error && !entries ? (
        <AdminErrorState
          title="The log could not be loaded"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : !entries ? (
        <ListSkeleton rows={8} />
      ) : entries.length === 0 ? (
        <EmptyState
          title={isFiltered ? 'No entries found' : 'No entries yet'}
          detail={isFiltered ? 'Try another word or fewer filters.' : undefined}
        />
      ) : (
        <List
          aria-label={props.title}
          aria-busy={query.isFetching}
          className={cn('transition-opacity', query.isPlaceholderData && 'opacity-60')}
        >
          {entries.map((entry) => (
            <LogRow key={entry.id} entry={entry} />
          ))}
        </List>
      )}
      {pagination && pagination.total > 0 && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.pages}
          totalItems={pagination.total}
          itemsPerPage={pagination.limit}
          onPageChange={(page) => {
            table.setPage(page)
            window.scrollTo({ top: 0 })
          }}
        />
      )}
    </AdminPage>
  )
}
