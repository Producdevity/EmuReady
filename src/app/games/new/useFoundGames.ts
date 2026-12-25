import { keepPreviousData, skipToken } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { getIGDBPlatformId } from '@/utils/system-platform-mapping'
import { type GameService } from './add-game-methods'
import { fromIgdb, fromTgdb } from './found-game'

interface Search {
  title: string
  system: RouterOutput['systems']['get'][number]
}

const QUERY_OPTIONS = {
  placeholderData: keepPreviousData,
  refetchOnWindowFocus: false,
  retry: false,
}

export function useFoundGames(service: GameService, search: Search | null) {
  const igdbQuery = api.igdb.searchGames.useQuery(
    search && service === 'igdb'
      ? { query: search.title, platformId: getIGDBPlatformId(search.system), limit: 20 }
      : skipToken,
    { ...QUERY_OPTIONS, select: (data) => data.games.map(fromIgdb) },
  )
  const tgdbQuery = api.tgdb.searchGames.useQuery(
    search && service === 'tgdb'
      ? { query: search.title, systemKey: search.system.key }
      : skipToken,
    {
      ...QUERY_OPTIONS,
      select: (data) => data.data.games.map((game) => fromTgdb(game, data.include)),
    },
  )
  return service === 'igdb' ? igdbQuery : tgdbQuery
}
