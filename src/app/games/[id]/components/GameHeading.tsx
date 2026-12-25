import Link from 'next/link'
import { Badge, Cover } from '@/components/ui'
import { AddGameReportButton } from '@/features/reports/game-reports/client/AddGameReportButton'
import { GameAnswer } from '@/features/reports/game-reports/client/GameAnswer'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { FollowGameButton } from './FollowGameButton'
import { type Game, type Viewer } from './game'
import { GameMenu } from './GameMenu'

interface Props {
  game: Game
  viewer: Viewer | null | undefined
}

export function GameHeading(props: Props) {
  const { game } = props

  return (
    <header className="mb-8 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4.5 gap-y-4 desk:grid-cols-[auto_minmax(0,1fr)_auto] desk:items-start desk:gap-x-6">
      <Cover
        title={game.title}
        src={getGameImageUrl(game)}
        size="page"
        preload
        className="desk:row-span-2"
      />
      <div className="min-w-0">
        <h1 className="text-[1.625rem] leading-[1.2] font-semibold text-balance wrap-anywhere desk:text-title">
          {game.title}
        </h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-soft">
          <Link
            href={`/games?systemId=${game.system.id}`}
            className="relative touch-area hover:text-accent"
          >
            {game.system.name}
          </Link>
          {game.isErotic && (
            <Badge variant="danger" size="sm">
              18+
            </Badge>
          )}
          <span className="text-sm">
            {'Added by '}
            {game.submitter ? (
              <Link
                href={`/users/${game.submitter.id}`}
                className="relative touch-area hover:text-accent"
              >
                {game.submitter.name ?? 'Anonymous'}
              </Link>
            ) : (
              'Anonymous'
            )}
          </span>
        </p>
      </div>
      <div className="flex flex-wrap gap-3 empty:hidden max-desk:col-span-2">
        <AddGameReportButton gameId={game.id} />
        <FollowGameButton gameId={game.id} gameStatus={game.status} />
        <GameMenu game={game} viewer={props.viewer} />
      </div>
      <div className="col-span-2">
        <GameAnswer gameId={game.id} />
      </div>
    </header>
  )
}
