import Link from 'next/link'
import { Badge, Cover } from '@/components/ui'
import { AddGameReportButton } from '@/features/reports/game-reports/client/AddGameReportButton'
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
    <header className="mb-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 basis-full items-center gap-4.5 desk:basis-0 desk:grow">
        <Cover
          title={game.title}
          src={getGameImageUrl(game)}
          size="md"
          preload
          className="desk:w-21"
        />
        <div className="min-w-0">
          <h1 className="text-[1.625rem] leading-[1.2] font-semibold text-balance wrap-anywhere desk:text-title">
            {game.title}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-soft">
            <Link href={`/games?systemId=${game.system.id}`} className="hover:text-accent">
              {game.system.name}
            </Link>
            {game.isErotic && (
              <Badge variant="danger" size="sm">
                18+
              </Badge>
            )}
          </p>
          <p className="text-sm text-soft">
            {'Added by '}
            {game.submitter ? (
              <Link href={`/users/${game.submitter.id}`} className="hover:text-accent">
                {game.submitter.name ?? 'Anonymous'}
              </Link>
            ) : (
              'Anonymous'
            )}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <AddGameReportButton gameId={game.id} />
        <FollowGameButton gameId={game.id} gameStatus={game.status} />
        <GameMenu game={game} viewer={props.viewer} />
      </div>
    </header>
  )
}
