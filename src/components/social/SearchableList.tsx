import { Search } from 'lucide-react'
import { type ReactNode } from 'react'
import { type z } from 'zod'
import { EmptyState, Input, List, ListSkeleton, LoadError, Pagination } from '@/components/ui'
import { useExistingPage } from '@/hooks/useExistingPage'
import { type PaginationResultSchema } from '@/schemas/pagination'
import { type useSearchableList } from './useSearchableList'

interface Props {
  list: ReturnType<typeof useSearchableList>
  query: {
    data?:
      | { visibility: 'hidden' }
      | { visibility?: 'visible'; pagination: z.output<typeof PaginationResultSchema> }
    isPending: boolean
    isError: boolean
    error: unknown
    isPlaceholderData: boolean
    refetch: () => void
  }
  searchLabel: string
  emptyText: string
  surface?: 'card' | 'flat'
  children: ReactNode
}

export function SearchableList(props: Props) {
  const { list, query, searchLabel } = props
  const { setPage } = list
  const pagination = query.data && 'pagination' in query.data ? query.data.pagination : null

  useExistingPage({
    page: list.input.page,
    pageCount: query.isPlaceholderData ? undefined : pagination?.pages,
    onPageChange: setPage,
  })

  if (query.isPending) return <ListSkeleton rows={4} />
  if (query.isError && !query.data) {
    return (
      <LoadError title="The list could not be loaded" error={query.error} onRetry={query.refetch} />
    )
  }
  if (!pagination) return <EmptyState title="This list is private" />

  const isSearching = list.input.search !== undefined

  return (
    <>
      {(pagination.total > 0 || isSearching) && (
        <Input
          type="search"
          aria-label={searchLabel}
          placeholder={searchLabel}
          leftIcon={<Search aria-hidden className="size-4.5" />}
          value={list.text}
          onChange={(event) => list.setText(event.target.value)}
          className="mb-3"
        />
      )}
      {pagination.total > 0 ? (
        <List surface={props.surface}>{props.children}</List>
      ) : (
        <EmptyState title={isSearching ? 'Nothing found' : props.emptyText} />
      )}
      <Pagination
        page={pagination.page}
        totalPages={pagination.pages}
        totalItems={pagination.total}
        itemsPerPage={pagination.limit}
        onPageChange={setPage}
      />
    </>
  )
}
