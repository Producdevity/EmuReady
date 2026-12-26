'use client'

import { useUser } from '@clerk/nextjs'
import dynamic from 'next/dynamic'
import { notFound } from 'next/navigation'
import { ReportList } from '@/app/listings/ReportList'
import { LoadError } from '@/components/ui'
import { api } from '@/lib/api'
import { isRefusedTRPCError } from '@/lib/trpc-client-errors'
import { ApprovalStatus } from '@orm'
import { type GamePreview } from './components/game-preview'
import { GameDetailsPageSkeleton } from './components/GameDetailsPageSkeleton'
import { GameHeading } from './components/GameHeading'
import { SimilarGames } from './components/SimilarGames'
import { useGameReports } from './useGameReports'

const GameReviewBar = dynamic(() =>
  import('./components/GameReviewBar').then((mod) => mod.GameReviewBar),
)

interface Props {
  gameId: string
  preview?: GamePreview
}

export function GameDetailsPage(props: Props) {
  const clerkUser = useUser()

  const gameQuery = api.games.byId.useQuery({ id: props.gameId })
  const { browser, isUntested } = useGameReports(props.gameId)
  const { data: viewer } = api.users.me.useQuery(undefined, { enabled: !!clerkUser.user })

  if (gameQuery.isPending) return <GameDetailsPageSkeleton preview={props.preview} />

  if (gameQuery.error && isRefusedTRPCError(gameQuery.error)) notFound()
  if (gameQuery.isLoadingError) {
    return (
      <LoadError
        title="The game could not be loaded"
        error={gameQuery.error}
        onRetry={() => gameQuery.refetch()}
        isRetrying={gameQuery.isRefetching}
        className="py-24"
      />
    )
  }

  const game = gameQuery.data

  const heading = (
    <>
      {game.status === ApprovalStatus.PENDING && <GameReviewBar game={game} viewer={viewer} />}
      <GameHeading game={game} viewer={viewer} browser={browser} />
    </>
  )

  if (!isUntested) return <ReportList browser={browser} header={heading} />

  return (
    <div className="page-width pt-5 pb-16 desk:pt-5.5">
      {heading}
      <SimilarGames system={game.system} />
    </div>
  )
}
