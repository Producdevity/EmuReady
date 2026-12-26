import { skipToken } from '@tanstack/react-query'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import {
  Badge,
  Button,
  Cover,
  EmptyState,
  List,
  ListRow,
  ListSkeleton,
  LoadError,
} from '@/components/ui'
import { CACHE_DURATIONS } from '@/data/constants'
import { api } from '@/lib/api'
import { ImageResults } from './ImageResults'

interface Props {
  search: string
  selectedUrl: string
  onPick: (url: string) => void
}

/** IGDB has the images per game, so the game comes first. */
export function IgdbImages(props: Props) {
  const [gameId, setGameId] = useState<number>()
  const gamesQuery = api.igdb.searchGames.useQuery(
    { query: props.search, limit: 10 },
    { staleTime: CACHE_DURATIONS.MEDIUM },
  )
  const imagesQuery = api.igdb.getGameImages.useQuery(
    gameId === undefined ? skipToken : { gameId },
    { staleTime: CACHE_DURATIONS.MEDIUM },
  )

  if (gameId !== undefined) {
    return (
      <div className="space-y-3">
        <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => setGameId(undefined)}>
          All games
        </Button>
        <ImageResults
          images={imagesQuery.data}
          error={imagesQuery.error}
          onRetry={() => void imagesQuery.refetch()}
          selectedUrl={props.selectedUrl}
          onPick={props.onPick}
        />
      </div>
    )
  }

  if (gamesQuery.isPending) return <ListSkeleton rows={4} hasCovers />

  if (gamesQuery.isError) {
    return (
      <LoadError
        title="The games could not be loaded"
        error={gamesQuery.error}
        onRetry={() => gamesQuery.refetch()}
        isRetrying={gamesQuery.isRefetching}
      />
    )
  }

  if (gamesQuery.data.games.length === 0) return <EmptyState title="No games found" />

  return (
    <List surface="flat">
      {gamesQuery.data.games.map((game) => (
        <ListRow
          key={game.id}
          title={game.name}
          detail={game.releaseDate && new Date(game.releaseDate).getFullYear()}
          leading={<Cover title={game.name} src={game.boxartUrl} size="sm" />}
          trailing={
            <>
              {game.isErotic && (
                <Badge variant="danger" size="sm">
                  18+
                </Badge>
              )}
              <ChevronRight aria-hidden className="size-4.5 text-soft" />
            </>
          }
          onClick={() => setGameId(game.id)}
        />
      ))}
    </List>
  )
}
