import { ChevronRight } from 'lucide-react'
import { type FoundGame, getShortDetails } from '@/app/games/new/found-game'
import { type useFoundGames } from '@/app/games/new/useFoundGames'
import {
  Badge,
  Cover,
  EmptyState,
  LoadError,
  List,
  ListRow,
  ListSkeleton,
  Section,
} from '@/components/ui'
import { getServerAnswer } from '@/lib/trpc-client-errors'
import { cn } from '@/lib/utils'
import { formatCountLabel } from '@/utils/text'

interface Props {
  serviceName: string
  gamesQuery: ReturnType<typeof useFoundGames>
  selectedId: number | undefined
  onSelect: (id: FoundGame['id']) => void
  getKnownGameId: (title: string) => string | undefined
}

export function FoundGames(props: Props) {
  const { gamesQuery } = props

  if (gamesQuery.isLoadingError) {
    return (
      <LoadError
        title="The games could not be loaded"
        detail={getServerAnswer(gamesQuery.error) ?? undefined}
        error={gamesQuery.error}
        onRetry={() => void gamesQuery.refetch()}
      />
    )
  }

  if (gamesQuery.isLoading) return <ListSkeleton rows={6} hasCovers />

  if (!gamesQuery.data) return null

  if (gamesQuery.data.length === 0) {
    return (
      <EmptyState
        title={`No games found on ${props.serviceName}`}
        detail="Check the spelling, or search the other service."
      />
    )
  }

  return (
    <Section
      title={`${formatCountLabel('game', gamesQuery.data.length)} on ${props.serviceName}`}
      className="pt-1"
    >
      <div
        inert={gamesQuery.isPlaceholderData}
        className={cn('transition-opacity', gamesQuery.isPlaceholderData && 'opacity-50')}
      >
        <List>
          {gamesQuery.data.map((game) => (
            <ListRow
              key={game.id}
              title={game.title}
              detail={getShortDetails(game)}
              leading={<Cover title={game.title} src={game.coverUrl} size="sm" />}
              trailing={
                <>
                  {game.isErotic && (
                    <Badge variant="danger" size="sm">
                      18+
                    </Badge>
                  )}
                  {props.getKnownGameId(game.title) && (
                    <Badge size="sm" className="shrink-0">
                      Already here
                    </Badge>
                  )}
                  <ChevronRight aria-hidden className="size-4.5 shrink-0 text-soft" />
                </>
              }
              isSelected={game.id === props.selectedId}
              onClick={() => props.onSelect(game.id)}
            />
          ))}
        </List>
        <p className="mt-3 text-sm text-soft">{`Game data from ${props.serviceName}.`}</p>
      </div>
    </Section>
  )
}
