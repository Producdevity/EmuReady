'use client'

import { useUser } from '@clerk/nextjs'
import { notFound } from 'next/navigation'
import { LoadError } from '@/components/ui'
import { GameReports } from '@/features/reports/game-reports/client/GameReports'
import { usePrefetchGameReports } from '@/features/reports/game-reports/client/usePrefetchGameReports'
import { api } from '@/lib/api'
import { isRefusedTRPCError } from '@/lib/trpc-client-errors'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus } from '@orm'
import { GameDetailsPageSkeleton } from './components/GameDetailsPageSkeleton'
import { GameHeading } from './components/GameHeading'
import { GameReviewBar } from './components/GameReviewBar'
import { SimilarGames } from './components/SimilarGames'

interface Props {
  gameId: string
}

export function GameDetailsPage(props: Props) {
  const clerkUser = useUser()

  const gameQuery = api.games.byId.useQuery({ id: props.gameId })
  usePrefetchGameReports(props.gameId)
  const { data: viewer } = api.users.me.useQuery(undefined, { enabled: !!clerkUser.user })

  if (gameQuery.isPending) return <GameDetailsPageSkeleton />

  if (gameQuery.isError) {
    if (isRefusedTRPCError(gameQuery.error)) notFound()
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

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      {game.status === ApprovalStatus.PENDING && <GameReviewBar game={game} viewer={viewer} />}
      <GameHeading game={game} viewer={viewer} />
      <GameReports
        gameId={game.id}
        canEdit={hasPermission(viewer?.permissions, PERMISSIONS.EDIT_ANY_LISTING)}
      />
      <SimilarGames gameId={game.id} system={game.system} />
    </div>
  )
}
