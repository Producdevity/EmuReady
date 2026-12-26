'use client'

import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { useGameReports } from '@/app/games/[id]/useGameReports'
import { ReportList } from '@/app/listings/ReportList'
import { AdminErrorState, AdminPage, StatusBadge } from '@/components/admin'
import { AsideLayout, ListSkeleton } from '@/components/ui'
import { api } from '@/lib/api'
import { isTRPCNotFoundError } from '@/lib/trpc-client-errors'
import { GameEditForm } from './components/GameEditForm'
import { GameLinks } from './components/GameLinks'

interface Props {
  gameId: string
}

export default function AdminGameEditClientPage(props: Props) {
  const query = api.games.byId.useQuery({ id: props.gameId })
  const { browser, isUntested } = useGameReports(props.gameId)
  const { data: game, error } = query

  return (
    <AdminPage
      title={game?.title ?? 'Edit game'}
      back={{ href: ADMIN_ROUTES.GAMES, label: 'Games' }}
      subtitle={game && `ID ${game.id}`}
      badge={game && <StatusBadge status={game.status} />}
    >
      {game ? (
        <>
          <AsideLayout from="xl" aside={<GameLinks game={game} />}>
            <GameEditForm key={game.id} game={game} />
          </AsideLayout>
          <section className="mt-10">
            {isUntested ? (
              <p className="text-soft">No reports yet.</p>
            ) : (
              <ReportList browser={browser} isEmbedded />
            )}
          </section>
        </>
      ) : error ? (
        <AdminErrorState
          title={isTRPCNotFoundError(error) ? 'Game not found' : undefined}
          error={error}
          message={
            isTRPCNotFoundError(error) ? 'The game was deleted or never existed.' : undefined
          }
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ListSkeleton rows={6} />
      )}
    </AdminPage>
  )
}
