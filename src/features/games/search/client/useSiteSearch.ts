import { keepPreviousData } from '@tanstack/react-query'
import { UI_CONSTANTS } from '@/data/constants'
import { GAME_SEARCH_MIN_LENGTH } from '@/features/games/search/shared/game-search.schemas'
import useDebouncedValue from '@/hooks/useDebouncedValue'
import { api } from '@/lib/api'

const DEVICES_SHOWN = 3
const EMULATORS_SHOWN = 3

/** The games, devices and emulators whose name matches the text. */
export function useSiteSearch(term: string) {
  const searchedTerm = useDebouncedValue(term, UI_CONSTANTS.DEBOUNCE_DELAY)
  const canSearch = term.length >= GAME_SEARCH_MIN_LENGTH
  const options = {
    enabled: canSearch && searchedTerm.length >= GAME_SEARCH_MIN_LENGTH,
    placeholderData: keepPreviousData,
  }
  const gamesQuery = api.games.search.useQuery({ query: searchedTerm }, options)
  const devicesQuery = api.devices.get.useQuery(
    { search: searchedTerm, sortField: 'listings', sortDirection: 'desc', limit: DEVICES_SHOWN },
    options,
  )
  const emulatorsQuery = api.emulators.get.useQuery(
    {
      search: searchedTerm,
      sortField: 'listingCount',
      sortDirection: 'desc',
      limit: EMULATORS_SHOWN,
    },
    options,
  )
  const queries = [gamesQuery, devicesQuery, emulatorsQuery]

  return {
    canSearch,
    games: gamesQuery.data?.games ?? [],
    gameCount: gamesQuery.data?.total ?? 0,
    devices: devicesQuery.data?.devices ?? [],
    emulators: emulatorsQuery.data?.emulators ?? [],
    isError: queries.some((query) => query.isError),
    isSearching: canSearch && (term !== searchedTerm || queries.some((query) => query.isFetching)),
    /** The results still belong to an earlier text. */
    isOutdated: term !== searchedTerm || queries.some((query) => query.isPlaceholderData),
  }
}
