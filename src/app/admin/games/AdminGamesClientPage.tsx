'use client'

import { Check, Copy, ExternalLink, ImageIcon, Pencil, Plus, Trash2, X } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import * as z from 'zod'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { getDeleteNote } from '@/app/admin/utils'
import { AdminPage, AdminTableView, CannotDeleteDialog } from '@/components/admin'
import {
  ActionMenuItem,
  ActionMenuLink,
  Button,
  FilterSelect,
  Modal,
  useConfirmDialog,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { GameSortField } from '@/schemas/game'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { reportCount } from '@/utils/report-count'
import { runWithToast } from '@/utils/runWithToast'
import { formatCountLabel, pluralize } from '@/utils/text'
import { ApprovalStatus } from '@orm'
import { getGameImages } from './components/game-images'
import { GameImageViewer } from './components/GameImageViewer'
import { GAME_COLUMNS, getGameTitleColumn, type ListedGame } from './game-columns'
import { useGameReview } from './useGameReview'

const FiltersSchema = z.object({
  systemId: z.string().catch(''),
  status: z.union([z.enum(ApprovalStatus), z.literal('')]).catch(''),
})

const STATUSES: { value: ApprovalStatus | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: ApprovalStatus.APPROVED, label: 'Approved' },
  { value: ApprovalStatus.PENDING, label: 'Pending' },
  { value: ApprovalStatus.REJECTED, label: 'Rejected' },
]

const editHref = (game: ListedGame) => `${ADMIN_ROUTES.GAMES}/${game.id}`
const TITLE_COLUMN = getGameTitleColumn(editHref)

export default function AdminGamesClientPage() {
  const table = useAdminTable({ sortFields: GameSortField.options })
  const { filters, setFilter, clearAll } = useAdminFilters(table, FiltersSchema)
  const viewer = api.users.me.useQuery().data
  const canApprove = hasPermission(viewer?.permissions, PERMISSIONS.APPROVE_GAMES)
  const canDelete = hasPermission(viewer?.permissions, PERMISSIONS.DELETE_GAMES)
  const confirm = useConfirmDialog()
  const systems = api.systems.get.useQuery().data ?? []
  const stats = api.games.stats.useQuery()
  const query = api.games.get.useQuery(
    {
      search: table.debouncedSearch || null,
      systemId: filters.systemId || null,
      status: filters.status || null,
      page: table.page,
      limit: table.limit,
      sortField: table.sortField,
      sortDirection: table.sortDirection,
      listingFilter: 'all',
    },
    { placeholderData: (previous) => previous },
  )
  const deleteGame = api.games.delete.useMutation()
  const review = useGameReview()
  const [gameInUse, setGameInUse] = useState<ListedGame | null>(null)
  const [gameWithImages, setGameWithImages] = useState<ListedGame | null>(null)
  const isFiltered = Boolean(table.search || filters.systemId || filters.status)

  async function remove(game: ListedGame) {
    if (reportCount(game._count) > 0) return setGameInUse(game)
    const confirmed = await confirm({
      title: `Delete ${game.title}?`,
      description: getDeleteNote('game'),
      confirmText: 'Delete game',
      cancelText: 'Keep game',
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    await runWithToast(async () => {
      await deleteGame.mutateAsync({ id: game.id })
      return `${game.title} deleted`
    }, 'Failed to delete the game')
    await review.refresh()
  }

  return (
    <AdminPage
      title="Games"
      actions={
        <>
          {canApprove && (
            <Button asChild variant="secondary">
              <Link href={ADMIN_ROUTES.GAME_APPROVALS}>
                {stats.data
                  ? `Game approvals, ${stats.data.pending.toLocaleString('en')}`
                  : 'Game approvals'}
              </Link>
            </Button>
          )}
          <Button asChild icon={Plus}>
            <Link href="/games/new">Add game</Link>
          </Button>
        </>
      }
      facts={
        stats.isError
          ? undefined
          : [
              { value: stats.data?.total, label: pluralize('game', stats.data?.total) },
              { value: stats.data?.approved, label: 'approved' },
              { value: stats.data?.pending, label: 'waiting' },
              { value: stats.data?.rejected, label: 'rejected' },
            ]
      }
    >
      <AdminTableView
        label="Games"
        table={table}
        titleColumn={TITLE_COLUMN}
        columns={GAME_COLUMNS}
        columnsStorageKey={storageKeys.columnVisibility.adminGames}
        searchLabel="Search games"
        filters={
          <>
            <FilterSelect
              label="System"
              options={[
                { value: '', label: 'All' },
                ...systems.map((system) => ({ value: system.id, label: system.name })),
              ]}
              value={filters.systemId}
              onChange={(value) => setFilter('systemId', value)}
            />
            <FilterSelect
              label="Status"
              options={STATUSES}
              value={filters.status}
              onChange={(value) => setFilter('status', value)}
            />
          </>
        }
        clear={{
          isActive: isFiltered,
          onClear: () => {
            table.setSearch('')
            clearAll()
          },
        }}
        rows={query.data?.games}
        getKey={(game) => game.id}
        query={query}
        pagination={query.data?.pagination}
        empty={
          isFiltered
            ? { title: 'No games found', detail: 'Try another search or filter.' }
            : { title: 'No games yet' }
        }
        getMenuLabel={(game) => `Actions for ${game.title}`}
        renderMenu={(game) => (
          <>
            <ActionMenuLink icon={Pencil} label="Edit" href={editHref(game)} />
            <ActionMenuLink icon={ExternalLink} label="View game" href={`/games/${game.id}`} />
            {getGameImages(game).length > 0 && (
              <ActionMenuItem
                icon={ImageIcon}
                label="View images"
                onSelect={() => setGameWithImages(game)}
              />
            )}
            <ActionMenuItem
              icon={Copy}
              label="Copy ID"
              onSelect={() => copyToClipboard(game.id, 'game ID')}
            />
            {canApprove && game.status !== ApprovalStatus.APPROVED && (
              <ActionMenuItem
                icon={Check}
                label="Approve"
                disabled={review.isDeciding}
                onSelect={() => void review.decide(game, ApprovalStatus.APPROVED)}
              />
            )}
            {canApprove && game.status !== ApprovalStatus.REJECTED && (
              <ActionMenuItem
                icon={X}
                label="Reject"
                isDanger
                disabled={review.isDeciding}
                onSelect={() => void review.decide(game, ApprovalStatus.REJECTED)}
              />
            )}
            {canDelete && (
              <ActionMenuItem
                icon={Trash2}
                label="Delete"
                isDanger
                onSelect={() => void remove(game)}
              />
            )}
          </>
        )}
      />
      {gameWithImages && (
        <Modal isOpen title={gameWithImages.title} onClose={() => setGameWithImages(null)}>
          <GameImageViewer game={gameWithImages} />
        </Modal>
      )}
      {gameInUse && (
        <CannotDeleteDialog name={gameInUse.title} onClose={() => setGameInUse(null)}>
          {`${formatCountLabel('Handheld Report', gameInUse._count.listings)} and ${formatCountLabel('PC Report', gameInUse._count.pcListings)} are about this game. You can reject the game to hide it.`}
        </CannotDeleteDialog>
      )}
    </AdminPage>
  )
}
