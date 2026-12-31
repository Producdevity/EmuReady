'use client'

import { keepPreviousData } from '@tanstack/react-query'
import Link from 'next/link'
import { isIncludedIn } from 'remeda'
import {
  Button,
  EmptyState,
  GroupedList,
  ListSkeleton,
  LoadError,
  Pagination,
  SegmentedControl,
} from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { useExistingPage } from '@/hooks/useExistingPage'
import { useUrlParams } from '@/hooks/useUrlParams'
import { api } from '@/lib/api'
import { useLocalizedDate } from '@/utils/date'
import { getPageParam } from '@/utils/url-params'
import { FeedRow } from './FeedRow'
import { FollowingEmptyState } from './FollowingEmptyState'
import { OwnHardwareButton } from './OwnHardwareButton'

const PAGE_SIZE = 20

const SCOPES = ['following', 'community'] as const
const TYPES = ['all', 'listing', 'pcListing'] as const

type FeedScope = (typeof SCOPES)[number]
type FeedType = (typeof TYPES)[number]

const SCOPE_OPTIONS: { value: FeedScope; label: string }[] = [
  { value: 'following', label: 'Users I follow' },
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
  const isOwnHardware = params.get('hardware') === 'mine' && type !== 'pcListing'
  const page = getPageParam(params)

  const feedQuery = api.social.getActivityFeed.useQuery(
    { page, limit: PAGE_SIZE, scope, type, isOwnHardware },
    { placeholderData: keepPreviousData },
  )
  const preferences = api.userPreferences.get.useQuery().data
  const ownDeviceIds = new Set(preferences?.devicePreferences.map((own) => own.deviceId))
  const feed = feedQuery.data
  const shownPageCount = feedQuery.isPlaceholderData ? undefined : feed?.pagination.pages

  function setFilter(name: 'scope' | 'type' | 'hardware', value: string, defaultValue: string) {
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

  useExistingPage({ page, pageCount: shownPageCount, onPageChange: setPage })

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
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
          {preferences && type !== 'pcListing' && (
            <OwnHardwareButton
              isActive={isOwnHardware}
              hasHardware={
                preferences.devicePreferences.length > 0 || preferences.socPreferences.length > 0
              }
              onChange={(isActive) => setFilter('hardware', isActive ? 'mine' : 'any', 'any')}
            />
          )}
        </div>

        {feedQuery.isPending ? (
          <ListSkeleton rows={6} hasCovers />
        ) : feedQuery.isLoadingError ? (
          <LoadError
            title="The reports could not be loaded"
            error={feedQuery.error}
            onRetry={() => feedQuery.refetch()}
          />
        ) : feedQuery.data.items.length > 0 ? (
          <GroupedList
            items={feedQuery.data.items}
            getHeading={(item) => formatDay(item.data.createdAt)}
          >
            {(item) => <FeedRow key={item.data.id} item={item} ownDeviceIds={ownDeviceIds} />}
          </GroupedList>
        ) : isOwnHardware ? (
          <EmptyState
            title="No reports for your device"
            detail={
              scope === 'following'
                ? 'Nobody you follow added a report for your device or chip.'
                : 'Nobody added a report for your device or chip.'
            }
            className="rounded-card bg-card-face shadow-raised"
          >
            {scope === 'following' ? (
              <Button variant="secondary" onClick={() => setFilter('hardware', 'any', 'any')}>
                View all reports
              </Button>
            ) : (
              <Button asChild variant="secondary">
                <Link href={REPORT_KINDS.handheld.path}>View all reports</Link>
              </Button>
            )}
          </EmptyState>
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
