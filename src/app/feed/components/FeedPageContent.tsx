'use client'

import { useUser } from '@clerk/nextjs'
import { Rss, Users, GamepadIcon, Monitor } from 'lucide-react'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { useCallback } from 'react'
import { isIncludedIn } from 'remeda'
import { LoadingSpinner, Pagination } from '@/components/ui'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { FeedCard } from './FeedCard'
import FollowingEmptyState from './FollowingEmptyState'
import { TypeChip } from './TypeChip'

const FEED_SCOPE_VALUES = ['following', 'community'] as const

const FEED_TYPE_VALUES = ['all', 'listing', 'pcListing'] as const

type FeedScope = (typeof FEED_SCOPE_VALUES)[number]

type FeedType = (typeof FEED_TYPE_VALUES)[number]

export function FeedPageContent() {
  const { user, isLoaded } = useUser()
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const rawScope = searchParams.get('scope')
  const scope: FeedScope = isIncludedIn(rawScope, FEED_SCOPE_VALUES) ? rawScope : 'following'
  const rawType = searchParams.get('type')
  const type: FeedType = isIncludedIn(rawType, FEED_TYPE_VALUES) ? rawType : 'all'
  const rawPage = Number(searchParams.get('page'))
  const page = rawPage >= 1 ? rawPage : 1

  const updateParams = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString())
      for (const [key, value] of Object.entries(updates)) {
        const isDefault =
          (key === 'scope' && value === 'following') ||
          (key === 'type' && value === 'all') ||
          (key === 'page' && value === '1')
        if (isDefault) {
          params.delete(key)
        } else {
          params.set(key, value)
        }
      }
      const qs = params.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [searchParams, router, pathname],
  )

  const feedQuery = api.social.getActivityFeed.useQuery(
    { page, limit: 20, scope, type },
    { enabled: !!user },
  )

  const handleScopeChange = (newScope: FeedScope) => {
    updateParams({ scope: newScope, type: 'all', page: '1' })
  }

  const handleTypeChange = (newType: FeedType) => {
    updateParams({ type: newType, page: '1' })
  }

  const handlePageChange = (newPage: number) => {
    updateParams({ page: String(newPage) })
  }

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="max-w-4xl mx-auto px-4 py-12 text-center">
          <Rss className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Activity Feed</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Sign in to see activity from users you follow.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Activity Feed</h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            {scope === 'following'
              ? 'Recent reports from users you follow'
              : 'Recent reports from the community'}
          </p>
        </div>

        <div className="flex items-center gap-2 mb-4">
          <div className="flex h-11 items-center gap-1 rounded-xl border border-gray-200 bg-gray-100/70 p-1 shadow-sm dark:border-gray-700 dark:bg-gray-900/60">
            <button
              type="button"
              onClick={() => handleScopeChange('following')}
              className={cn(
                'h-9 px-4 rounded-lg text-sm font-semibold transition',
                scope === 'following'
                  ? 'bg-white text-gray-900 shadow-md dark:bg-gray-800 dark:text-gray-100'
                  : 'text-gray-600 hover:bg-white/70 dark:text-gray-300 dark:hover:bg-gray-800/70',
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                Following
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleScopeChange('community')}
              className={cn(
                'h-9 px-4 rounded-lg text-sm font-semibold transition',
                scope === 'community'
                  ? 'bg-white text-gray-900 shadow-md dark:bg-gray-800 dark:text-gray-100'
                  : 'text-gray-600 hover:bg-white/70 dark:text-gray-300 dark:hover:bg-gray-800/70',
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <Rss className="w-4 h-4" />
                Community
              </span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-6">
          <TypeChip active={type === 'all'} onClick={() => handleTypeChange('all')} label="All" />
          <TypeChip
            active={type === 'listing'}
            onClick={() => handleTypeChange('listing')}
            label="Handheld"
            icon={<GamepadIcon className="w-3.5 h-3.5" />}
          />
          <TypeChip
            active={type === 'pcListing'}
            onClick={() => handleTypeChange('pcListing')}
            label="PC"
            icon={<Monitor className="w-3.5 h-3.5" />}
          />
        </div>

        {feedQuery.isPending ? (
          <div className="flex items-center justify-center py-20">
            <LoadingSpinner size="lg" />
          </div>
        ) : feedQuery.data?.items.length === 0 ? (
          scope === 'following' ? (
            <FollowingEmptyState />
          ) : (
            <div className="text-center py-20">
              <Rss className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                No reports yet
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                No community reports match your filters.
              </p>
            </div>
          )
        ) : (
          <>
            <div className="space-y-4">
              {feedQuery.data?.items.map((item) => (
                <FeedCard key={`${item.type}-${item.data.id}`} item={item} />
              ))}
            </div>

            {feedQuery.data && feedQuery.data.pagination.pages > 1 && (
              <div className="mt-8 flex justify-center">
                <Pagination
                  page={feedQuery.data.pagination.page}
                  totalPages={feedQuery.data.pagination.pages}
                  totalItems={feedQuery.data.pagination.total}
                  itemsPerPage={feedQuery.data.pagination.limit}
                  onPageChange={handlePageChange}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
