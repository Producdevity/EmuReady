'use client'

import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { AdminErrorState, AdminPage, StatusBadge } from '@/components/admin'
import { AsideLayout, ListSkeleton } from '@/components/ui'
import { GameReports } from '@/features/reports/game-reports/client/GameReports'
import { api } from '@/lib/api'
import { isTRPCNotFoundError } from '@/lib/trpc-client-errors'
import getErrorMessage from '@/utils/getErrorMessage'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { GameEditForm } from './components/GameEditForm'
import { GameLinks } from './components/GameLinks'

interface Props {
  gameId: string
}

export default function AdminGameEditClientPage(props: Props) {
  const query = api.games.byId.useQuery({ id: props.gameId })
  const viewer = api.users.me.useQuery().data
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
            <h2 className="mb-4 text-section">Reports</h2>
            <GameReports
              gameId={game.id}
              empty={<p className="text-soft">No reports yet.</p>}
              canEdit={hasPermission(viewer?.permissions, PERMISSIONS.EDIT_ANY_LISTING)}
            />
          </section>
        </>
      ) : error ? (
        <AdminErrorState
          title={isTRPCNotFoundError(error) ? 'Game not found' : undefined}
          message={
            isTRPCNotFoundError(error)
              ? 'The game was deleted or never existed.'
              : getErrorMessage(error)
          }
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ListSkeleton rows={6} />
      )}
    </AdminPage>
  )
}
