import { GameTile } from '@/components/games/GameTile'
import { Badge } from '@/components/ui'
import { type BrowseGame } from '@/features/reports/browse/shared/report-browse.schemas'
import { type ListingType } from '@/schemas/common'

const HARDWARE_TEXT: Record<
  ListingType,
  Record<NonNullable<BrowseGame['otherVerdict']>['hardware'], string>
> = {
  handheld: { all: 'All devices', own: 'My device' },
  pc: { all: 'All PCs', own: 'My PC' },
}

interface Props {
  game: BrowseGame
  ratingLabels: ReadonlyMap<number, string>
  type: ListingType
  /** The only device in the filters, which the game opens with. */
  deviceId?: string
  preload?: boolean
}

export function GameCard(props: Props) {
  const { game } = props
  const other = game.otherVerdict
  const otherRating = other && props.ratingLabels.get(other.rank)

  return (
    <GameTile
      game={game}
      rating={
        game.rank === null ? null : { rank: game.rank, label: props.ratingLabels.get(game.rank) }
      }
      reportCount={game.reportCount}
      deviceId={props.deviceId}
      preload={props.preload}
    >
      {other && otherRating && (
        <span className="block text-sm leading-5 text-soft">
          {`${HARDWARE_TEXT[props.type][other.hardware]}: ${otherRating}`}
        </span>
      )}
      {game.isPending && (
        <Badge variant="warning" size="sm" className="mt-1.5">
          Under review
        </Badge>
      )}
    </GameTile>
  )
}
