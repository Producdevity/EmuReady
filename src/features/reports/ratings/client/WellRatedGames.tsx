import { GameTile } from '@/components/games/GameTile'
import { cn } from '@/lib/utils'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  games: RouterOutput['reportRatings']['wellRatedGames']['games']
  /** Names the system of each game, for a list with games of several systems. */
  hasSystems?: boolean
  /** Opens the games with this device filtered. */
  deviceId?: string
  className?: string
}

export function WellRatedGames(props: Props) {
  return (
    <ul className={cn('grid gap-x-3.5 gap-y-6', props.className)}>
      {props.games.map((entry) => (
        <li key={entry.game.id} className="min-w-0">
          <GameTile
            {...entry}
            systemName={props.hasSystems ? entry.game.system.name : undefined}
            deviceId={props.deviceId}
          />
        </li>
      ))}
    </ul>
  )
}
