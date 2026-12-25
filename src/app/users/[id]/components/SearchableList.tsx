import { Search } from 'lucide-react'
import { type ReactNode } from 'react'
import { EmptyState, Input, List, ListSkeleton, LoadError, Pagination } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { type useSearchableList } from './useSearchableList'

type FollowedGames = RouterOutput['gameFollows']['getFollowedGames']
type ListPagination = Extract<FollowedGames, { visibility: 'visible' }>['pagination']

interface Props {
  list: ReturnType<typeof useSearchableList>
  query: {
    data?: { visibility: 'hidden' } | { visibility: 'visible'; pagination: ListPagination }
    isPending: boolean
    isError: boolean
    refetch: () => void
  }
  emptyText: string
  children: ReactNode
}

export function SearchableList(props: Props) {
  const { list, query } = props

  if (query.isPending) return <ListSkeleton rows={4} />
  if (query.isError) {
    return <LoadError title="The list could not be loaded" onRetry={query.refetch} />
  }
  if (query.data?.visibility !== 'visible') return <EmptyState title="This list is private" />

  const { pagination } = query.data
  const isSearching = list.input.search !== undefined

  return (
    <>
      {(pagination.total > 0 || isSearching) && (
        <Input
          type="search"
          aria-label="Search"
          placeholder="Search"
          leftIcon={<Search aria-hidden className="size-4.5" />}
          value={list.text}
          onChange={(event) => list.setText(event.target.value)}
          className="mb-3"
        />
      )}
      {pagination.total > 0 ? (
        <List surface="flat">{props.children}</List>
      ) : (
        <EmptyState title={isSearching ? 'Nothing found' : props.emptyText} />
      )}
      <Pagination
        page={pagination.page}
        totalPages={pagination.pages}
        totalItems={pagination.total}
        itemsPerPage={pagination.limit}
        onPageChange={list.setPage}
      />
    </>
  )
}
