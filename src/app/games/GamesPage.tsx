'use client'

import { useUser } from '@clerk/nextjs'
import Link from 'next/link'
import { Suspense, type ChangeEvent } from 'react'
import { isDefined } from 'remeda'
import { Pagination, LoadingSpinner, Button } from '@/components/ui'
import { useSearchTracking } from '@/hooks/useSearchTracking'
import { useUrlParams } from '@/hooks/useUrlParams'
import { useUrlSearch } from '@/hooks/useUrlSearch'
import { api } from '@/lib/api'
import { filterNullAndEmpty } from '@/utils/filter'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm'
import GameCard from './components/GameCard'
import GameFilters from './components/GameFilters'

const ABOVE_FOLD_IMAGE_COUNT = 4 // First row on largest grid (xl:grid-cols-4)

function GamesContent() {
  const { user } = useUser()
  const urlParams = useUrlParams()
  const limit = 12

  const getInitialSystemId = () => {
    const urlSystemId = urlParams.params.get('systemId')
    return urlSystemId && urlSystemId !== 'undefined' ? urlSystemId : ''
  }

  const getInitialPage = () => {
    const urlPage = urlParams.params.get('page')
    const pageNum = urlPage ? parseInt(urlPage, 10) : 1
    return Number.isSafeInteger(pageNum) &&
      pageNum > 0 &&
      Number.isSafeInteger((pageNum - 1) * limit)
      ? pageNum
      : 1
  }

  const getInitialHideGames = () => {
    const urlHideGames = urlParams.params.get('hideNoListings')
    return urlHideGames !== null ? urlHideGames === 'true' : true
  }

  const getInitialListingFilter = () => {
    const urlFilter = urlParams.params.get('listingFilter') as
      | 'all'
      | 'withListings'
      | 'noListings'
      | null
    if (urlFilter && ['all', 'withListings', 'noListings'].includes(urlFilter)) {
      return urlFilter
    }
    // Default based on old hideNoListings parameter
    return getInitialHideGames() ? 'withListings' : 'all'
  }

  // Get values from URL
  const page = getInitialPage()
  const systemId = getInitialSystemId()
  const hideGamesWithNoListings = getInitialHideGames()
  const listingFilter = getInitialListingFilter()

  const [inputValue, setInputValue, search] = useUrlSearch(urlParams, 500)

  const updateFilters = (updates: {
    systemId?: string
    page?: number
    hideNoListings?: boolean
    listingFilter?: 'all' | 'withListings' | 'noListings'
  }) => {
    urlParams.changeParams(
      (params) => {
        const setParam = (key: string, value: string | undefined, defaultValue: string) => {
          if (value === undefined) return
          if (value === defaultValue) params.delete(key)
          else params.set(key, value)
        }

        setParam('systemId', updates.systemId, '')
        setParam('page', updates.page?.toString(), '1')
        setParam('hideNoListings', updates.hideNoListings?.toString(), 'true')
        setParam('listingFilter', updates.listingFilter, 'withListings')
      },
      { push: true },
    )
  }

  const userQuery = api.users.me.useQuery(undefined, {
    enabled: !!user,
  })
  const systemsQuery = api.systems.get.useQuery()

  const gamesQuery = api.games.get.useQuery(
    filterNullAndEmpty({
      search: search.trim() || undefined,
      systemId: systemId || undefined,
      hideGamesWithNoListings,
      listingFilter,
      limit,
      page,
    }),
  )

  const games = gamesQuery.data?.games ?? []
  const pagination = gamesQuery.data?.pagination

  const trackSearch = useSearchTracking('games')

  const handleSearchChange = (ev: ChangeEvent<HTMLInputElement>) => {
    setInputValue(ev.target.value)
    trackSearch(ev.target.value)
  }

  const handleSystemChange = (value: string | null) => {
    const newSystemId = value || ''
    updateFilters({ systemId: newSystemId, page: 1 })
  }

  const handlePageChange = (newPage: number) => {
    updateFilters({ page: newPage })
  }

  const handleHideGamesWithNoListingsChange = (hide: boolean) => {
    updateFilters({ hideNoListings: hide, page: 1 })
  }

  const handleListingFilterChange = (filter: 'all' | 'withListings' | 'noListings') => {
    updateFilters({
      listingFilter: filter,
      hideNoListings: filter === 'withListings',
      page: 1,
    })
  }

  // Moderators can add games manually, others use IGDB search
  const addGameHref = hasRolePermission(userQuery.data?.role, Role.MODERATOR)
    ? '/games/new'
    : '/games/new/search/v2'

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-900 py-6 px-4">
      <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-4 mb-8">
        <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
          Games Library
        </h1>
        {user && userQuery.data && (
          <Button asChild variant="fancy">
            <Link href={addGameHref}>Add Game</Link>
          </Button>
        )}
      </div>
      <div className="max-w-7xl mx-auto">
        <GameFilters
          search={inputValue}
          systemId={systemId}
          hideGamesWithNoListings={hideGamesWithNoListings}
          listingFilter={listingFilter}
          systems={systemsQuery.data}
          onSearchChange={handleSearchChange}
          onSystemChange={handleSystemChange}
          onHideGamesWithNoListingsChange={handleHideGamesWithNoListingsChange}
          onListingFilterChange={handleListingFilterChange}
        />

        {gamesQuery.isPending ? (
          <LoadingSpinner text="Loading games..." />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {games.map((game, index) => (
                <GameCard key={game.id} game={game} eagerLoad={index < ABOVE_FOLD_IMAGE_COUNT} />
              ))}
            </div>

            {games.length === 0 && (
              <div className="text-center py-12">
                <p className="text-xl text-gray-500 dark:text-gray-400">
                  No games found matching your criteria.
                </p>
              </div>
            )}
          </>
        )}

        {isDefined(pagination?.pages) && pagination.pages > 1 && (
          <Pagination
            page={page}
            totalPages={pagination.pages}
            totalItems={pagination.total}
            itemsPerPage={limit}
            onPageChange={handlePageChange}
          />
        )}

        {user && userQuery.data && (
          <div className="mt-12 text-center">
            <Link
              href={addGameHref}
              className="px-6 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-medium text-lg shadow-md hover:shadow-lg transition-all duration-200 hover:from-blue-600 hover:to-indigo-700"
            >
              Add a Game
            </Link>
          </div>
        )}
      </div>
    </main>
  )
}

export default function GamesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-96">
          <LoadingSpinner />
        </div>
      }
    >
      <GamesContent />
    </Suspense>
  )
}
