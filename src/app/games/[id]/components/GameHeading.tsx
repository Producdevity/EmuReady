import dynamic from 'next/dynamic'
import Link from 'next/link'
import { getAnswerFilters } from '@/app/games/[id]/answer-filters'
import { type GameReportsBrowser } from '@/app/games/[id]/useGameReports'
import { Badge } from '@/components/ui'
import { AddGameReportButton } from '@/features/reports/game-reports/client/AddGameReportButton'
import { GameAnswer } from '@/features/reports/game-reports/client/GameAnswer'
import { type FirstGamePage } from '@/types/first-pages'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { FollowGameButton } from './FollowGameButton'
import { type Game, type Viewer } from './game'
import { GameDeviceButton } from './GameDeviceButton'
import { GameHeadingLayout } from './GameHeadingLayout'

const GameMenu = dynamic(() => import('./GameMenu').then((mod) => mod.GameMenu))

interface Props {
  game: Game
  viewer: Viewer | null | undefined
  browser: GameReportsBrowser
  sentAnswer?: FirstGamePage['answer']
}

export function GameHeading(props: Props) {
  const { game, browser } = props

  return (
    <GameHeadingLayout
      title={game.title}
      cover={getGameImageUrl(game)}
      details={
        <>
          <Link
            href={`/games?systemId=${game.system.id}`}
            className="relative touch-area hover:text-accent"
          >
            {game.system.name}
          </Link>
          {game.isErotic && <Badge>18+</Badge>}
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
        </>
      }
      device={browser.type === 'handheld' && <GameDeviceButton browser={browser} />}
      actions={
        <>
          <AddGameReportButton gameId={game.id} type={browser.type} />
          <FollowGameButton gameId={game.id} gameStatus={game.status} />
          {props.viewer && <GameMenu game={game} viewer={props.viewer} />}
        </>
      }
    >
      <GameAnswer
        gameId={game.id}
        filters={getAnswerFilters(browser)}
        sentAnswer={props.sentAnswer}
      />
    </GameHeadingLayout>
  )
}
