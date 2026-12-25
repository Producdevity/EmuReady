'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { isIncludedIn } from 'remeda'
import {
  EmptyState,
  GroupedList,
  ListSkeleton,
  LoadError,
  Pagination,
  SegmentedControl,
} from '@/components/ui'
import { useUrlParams } from '@/hooks/useUrlParams'
import { api } from '@/lib/api'
import { useLocalizedDate } from '@/utils/date'
import { FeedRow } from './FeedRow'
import { FollowingEmptyState } from './FollowingEmptyState'

const PAGE_SIZE = 20

const SCOPES = ['following', 'community'] as const
const TYPES = ['all', 'listing', 'pcListing'] as const

type FeedScope = (typeof SCOPES)[number]
type FeedType = (typeof TYPES)[number]

const SCOPE_OPTIONS: { value: FeedScope; label: string }[] = [
  { value: 'following', label: 'People I follow' },
  { value: 'community', label: 'Everyone' },
]
const TYPE_OPTIONS: { value: FeedType; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'listing', label: 'Handheld' },
  { value: 'pcListing', label: 'PC' },
]

export function FeedContent() {
  const { formatDay } = useLocalizedDate()
  const { params, changeParams } = useUrlParams()

  const scopeParam = params.get('scope')
  const scope = isIncludedIn(scopeParam, SCOPES) ? scopeParam : 'following'
  const typeParam = params.get('type')
  const type = isIncludedIn(typeParam, TYPES) ? typeParam : 'all'
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1)

  const feedQuery = api.social.getActivityFeed.useQuery(
    { page, limit: PAGE_SIZE, scope, type },
    { placeholderData: keepPreviousData },
  )
  const feed = feedQuery.data

  function setFilter(name: 'scope' | 'type', value: string, defaultValue: string) {
    changeParams((next) => {
      if (value === defaultValue) next.delete(name)
      else next.set(name, value)
      next.delete('page')
    })
  }

  function setPage(nextPage: number) {
    changeParams((next) => {
      if (nextPage > 1) next.set('page', String(nextPage))
      else next.delete('page')
    })
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="page-width pt-6 pb-8 desk:pt-10">
      <div className="mx-auto max-w-210">
        <h1 className="text-title">Activity</h1>
        <div className="mt-5 mb-7 flex flex-wrap gap-3.5">
          <SegmentedControl
            label="Whose reports"
            options={SCOPE_OPTIONS}
            value={scope}
            onChange={(value) => setFilter('scope', value, 'following')}
            className="max-sm:w-full"
          />
          <SegmentedControl
            label="Kind of report"
            options={TYPE_OPTIONS}
            value={type}
            onChange={(value) => setFilter('type', value, 'all')}
            className="max-sm:w-full"
          />
        </div>

        {feedQuery.isPending ? (
          <ListSkeleton rows={6} />
        ) : feedQuery.isError ? (
          <LoadError title="The reports could not be loaded" onRetry={() => feedQuery.refetch()} />
        ) : feedQuery.data.items.length > 0 ? (
          <GroupedList
            items={feedQuery.data.items}
            getHeading={(item) => formatDay(item.data.createdAt)}
          >
            {(item) => <FeedRow key={item.data.id} item={item} />}
          </GroupedList>
        ) : scope === 'following' && type === 'all' ? (
          <FollowingEmptyState />
        ) : (
          <EmptyState title="No reports yet" className="rounded-card bg-card-face shadow-raised" />
        )}

        {feed && (
          <Pagination
            page={page}
            totalPages={feed.pagination.pages}
            totalItems={feed.pagination.total}
            itemsPerPage={feed.pagination.limit}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  )
}
