import { useCallback } from 'react'
import { PAGINATION } from '@/data/constants'
import storageKeys from '@/data/storageKeys'
import { type RouterInput } from '@/types/trpc'
import { parseArrayParam, parseNumberArrayParam } from '@/utils/parse-params'
import { useUrlFilterState } from '../shared/hooks/useUrlFilterState'

type SortField = NonNullable<RouterInput['listings']['get']['sortField']>

/**
 * Hook for managing listings filter state through URL parameters
 * Uses proper URL state management without hacks
 */
function useListingsState() {
  const baseState = useUrlFilterState<SortField>({
    basePath: '/listings',
    storageKey: storageKeys.pagination.listingsPageSize,
    maxLimit: PAGINATION.PUBLIC_MAX_LIMIT_LISTINGS,
  })

  // Parse domain-specific filter values from URL
  const systemIds = parseArrayParam(baseState.getParam('systemIds'))
  const deviceIds = parseArrayParam(baseState.getParam('deviceIds'))
  const socIds = parseArrayParam(baseState.getParam('socIds'))
  const emulatorIds = parseArrayParam(baseState.getParam('emulatorIds'))
  const performanceIds = parseNumberArrayParam(baseState.getParam('performanceIds'))

  // Domain-specific setters
  const setSystemIds = useCallback(
    (values: string[]) => {
      baseState.updateFilters({ systemIds: values })
    },
    [baseState],
  )

  const setDeviceIds = useCallback(
    (values: string[]) => {
      baseState.updateFilters({ deviceIds: values })
    },
    [baseState],
  )

  const setSocIds = useCallback(
    (values: string[]) => {
      baseState.updateFilters({ socIds: values })
    },
    [baseState],
  )

  const setEmulatorIds = useCallback(
    (values: string[]) => {
      baseState.updateFilters({ emulatorIds: values })
    },
    [baseState],
  )

  const setPerformanceIds = useCallback(
    (values: number[]) => {
      baseState.updateFilters({ performanceIds: values })
    },
    [baseState],
  )

  const clearAllFilters = useCallback(() => {
    baseState.updateFilters({
      systemIds: [],
      deviceIds: [],
      socIds: [],
      emulatorIds: [],
      performanceIds: [],
      search: null,
    })
  }, [baseState])

  return {
    // Current filter values from URL for actual filtering
    systemIds,
    search: baseState.search,
    page: baseState.page,
    limit: baseState.limit,
    deviceIds,
    socIds,
    emulatorIds,
    performanceIds,
    sortField: baseState.sortField,
    sortDirection: baseState.sortDirection,
    myListings: baseState.myListings,

    // Local input value for responsive UI
    searchInput: baseState.searchInput,

    // Individual setter functions
    setSystemIds,
    setSearch: baseState.setSearch,
    setPage: baseState.setPage,
    setLimit: baseState.setLimit,
    setDeviceIds,
    setSocIds,
    setEmulatorIds,
    setPerformanceIds,
    setSortField: baseState.setSortField,
    setSortDirection: baseState.setSortDirection,
    setMyListings: baseState.setMyListings,

    // Helpers
    handleSort: baseState.handleSort,
    clearAllFilters,
  }
}

export default useListingsState
