'use client'

import { useUser } from '@clerk/nextjs'
import { notFound } from 'next/navigation'
import { Button, EmptyState } from '@/components/ui'
import { GameReports } from '@/features/reports/game-reports/client/GameReports'
import { api } from '@/lib/api'
import { isTRPCNotFoundError } from '@/lib/trpc-client-errors'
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

  // A query sent before Clerk knows the session is reset and sent again once it does.
  const gameQuery = api.games.byId.useQuery({ id: props.gameId }, { enabled: clerkUser.isLoaded })
  const { data: viewer } = api.users.me.useQuery(undefined, { enabled: !!clerkUser.user })

  if (gameQuery.isPending) return <GameDetailsPageSkeleton />

  if (gameQuery.isError) {
    if (isTRPCNotFoundError(gameQuery.error)) notFound()
    return (
      <EmptyState title="The game could not be loaded" className="py-24">
        <Button variant="secondary" onClick={() => void gameQuery.refetch()}>
          Try again
        </Button>
      </EmptyState>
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
