import { Search } from 'lucide-react'
import { type ReactNode, useEffect } from 'react'
import { type z } from 'zod'
import { EmptyState, Input, List, ListSkeleton, LoadError, Pagination } from '@/components/ui'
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
  searchLabel?: string
  emptyText: string
  surface?: 'card' | 'flat'
  children: ReactNode
}

export function SearchableList(props: Props) {
  const { list, query, searchLabel = 'Search' } = props
  const { page } = list.input
  const { setPage } = list
  const pagination = query.data && 'pagination' in query.data ? query.data.pagination : null
  const lastPage = Math.max(1, pagination?.pages ?? page)

  useEffect(() => {
    // The last row of the last page can be removed.
    if (!query.isPlaceholderData && page > lastPage) setPage(lastPage)
  }, [query.isPlaceholderData, page, lastPage, setPage])

  if (query.isPending) return <ListSkeleton rows={4} />
  if (query.isError) {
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
