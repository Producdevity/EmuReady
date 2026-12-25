'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { type z } from 'zod'
import { EmptyState, List, ListSkeleton, LoadError, Pagination } from '@/components/ui'
import {
  useBulkBookmarkStatuses,
  getBookmarkStatus,
} from '@/features/bookmarks/client/hooks/useBulkBookmarkStatuses'
import { type BookmarkFiltersSchema } from '@/features/bookmarks/shared/bookmark-filters.schemas'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { type RouterOutput } from '@/types/trpc'
import { BookmarkRow } from './BookmarkRow'

interface Props {
  variant: ListingType
  userId: string
  page: number
  limit: number
  search: string
  filters: z.output<typeof BookmarkFiltersSchema>
  hasFilters: boolean
  onPageChange: (page: number) => void
  emptyContent: ReactNode
}

type BookmarkPagination = Extract<
  RouterOutput['bookmarks']['getListingBookmarks'],
  { visibility: 'visible' }
>['pagination']

export function BookmarkList(props: Props) {
  const input = {
    userId: props.userId,
    page: props.page,
    limit: props.limit,
    search: props.search || undefined,
    ...props.filters,
  }
  const listingQuery = api.bookmarks.getListingBookmarks.useQuery(input, {
    placeholderData: keepPreviousData,
    enabled: props.variant === 'handheld',
  })

  const pcQuery = api.bookmarks.getPcListingBookmarks.useQuery(input, {
    placeholderData: keepPreviousData,
    enabled: props.variant === 'pc',
  })

  const query = props.variant === 'handheld' ? listingQuery : pcQuery
  const paginationScope = JSON.stringify([
    props.userId,
    props.variant,
    props.limit,
    props.search,
    props.filters,
  ])
  const [lastPagination, setLastPagination] = useState<{
    scope: string
    pagination: BookmarkPagination
  } | null>(null)
  if (
    query.data?.visibility === 'visible' &&
    !query.isPlaceholderData &&
    (lastPagination?.scope !== paginationScope ||
      lastPagination.pagination !== query.data.pagination)
  ) {
    setLastPagination({ scope: paginationScope, pagination: query.data.pagination })
  } else if (query.data?.visibility === 'hidden' && lastPagination !== null) {
    setLastPagination(null)
  }
  const pagination =
    query.data?.visibility === 'visible'
      ? query.data.pagination
      : query.data?.visibility !== 'hidden' && lastPagination?.scope === paginationScope
        ? lastPagination.pagination
        : null
  const paginationControls = pagination && pagination.pages > 1 && (
    <Pagination
      page={props.page}
      totalPages={pagination.pages}
      totalItems={pagination.total}
      itemsPerPage={props.limit}
      onPageChange={props.onPageChange}
    />
  )

  const ids =
    props.variant === 'handheld'
      ? listingQuery.data?.visibility === 'visible'
        ? listingQuery.data.items.map((item) => item.listing.id)
        : []
      : pcQuery.data?.visibility === 'visible'
        ? pcQuery.data.items.map((item) => item.pcListing.id)
        : []
  const bookmarks = useBulkBookmarkStatuses(props.variant, ids)

  const page = props.page
  const onPageChange = props.onPageChange
  useEffect(() => {
    if (
      query.isError ||
      query.isFetching ||
      query.isPlaceholderData ||
      query.data?.visibility !== 'visible'
    )
      return
    const lastPage = Math.max(1, query.data.pagination.pages)
    if (page > lastPage) onPageChange(lastPage)
  }, [page, onPageChange, query.data, query.isError, query.isFetching, query.isPlaceholderData])

  if (query.isError) {
    return (
      <>
        <LoadError
          title="The saved reports could not be loaded"
          error={query.error}
          onRetry={() => query.refetch()}
          isRetrying={query.isRefetching}
        />
        {paginationControls}
      </>
    )
  }

  if (query.isPending) return <ListSkeleton rows={6} />
  if (query.data?.visibility !== 'visible') return props.emptyContent

  if (query.data.items.length === 0) {
    return props.hasFilters ? (
      <EmptyState title="No saved reports found" detail="Try another search or filter." />
    ) : (
      props.emptyContent
    )
  }

  return (
    <>
      <List>
        {props.variant === 'handheld'
          ? listingQuery.data?.visibility === 'visible' &&
            listingQuery.data.items.map((item) => (
              <BookmarkRow
                key={item.id}
                item={item}
                variant="handheld"
                status={getBookmarkStatus(bookmarks, item.listing.id)}
              />
            ))
          : pcQuery.data?.visibility === 'visible' &&
            pcQuery.data.items.map((item) => (
              <BookmarkRow
                key={item.id}
                item={item}
                variant="pc"
                status={getBookmarkStatus(bookmarks, item.pcListing.id)}
              />
            ))}
      </List>
      {paginationControls}
    </>
  )
}
