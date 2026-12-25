'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { z } from 'zod'
import { GameCover } from '@/app/admin/components/GameCover'
import { FailedDecisions, ShortcutsLine, useReviewQueue } from '@/app/admin/components/queue'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { useGameReview } from '@/app/admin/games/useGameReview'
import { AdminPage, AdminToolbar, BulkBar, SplitList } from '@/components/admin'
import {
  Badge,
  Button,
  FilterSelect,
  LocalizedDate,
  SegmentedControl,
  useConfirmDialog,
} from '@/components/ui'
import { useAdminFilters, useAdminTable, useSelection, useSortSelect } from '@/hooks/admin'
import { api } from '@/lib/api'
import { GameSortField } from '@/schemas/game'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { runWithToast } from '@/utils/runWithToast'
import { formatCountLabel } from '@/utils/text'
import { ApprovalStatus, Prisma } from '@orm'
import { GameReviewCard } from './components/GameReviewCard'
import { type ReviewedGame } from './components/reviewed-game'

const FiltersSchema = z.object({
  status: z.enum(ApprovalStatus).catch(ApprovalStatus.PENDING),
})

const SORTS = [
  { value: 'submittedAt:asc', label: 'Oldest first' },
  { value: 'submittedAt:desc', label: 'Newest first' },
  { value: 'title:asc', label: 'Title' },
  { value: 'system.name:asc', label: 'System' },
]

const EMPTY: Record<ApprovalStatus, { title: string; detail?: string }> = {
  [ApprovalStatus.PENDING]: { title: 'No games are waiting', detail: 'New games appear here.' },
  [ApprovalStatus.APPROVED]: { title: 'No approved games' },
  [ApprovalStatus.REJECTED]: { title: 'No rejected games' },
}

export default function GameApprovalsClientPage() {
  const table = useAdminTable({
    sortFields: GameSortField.options,
    defaultLimit: 20,
    defaultSortField: 'submittedAt',
    defaultSortDirection: Prisma.SortOrder.asc,
  })
  const { filters, setFilter } = useAdminFilters(table, FiltersSchema)
  const isPending = filters.status === ApprovalStatus.PENDING
  const utils = api.useUtils()
  const confirm = useConfirmDialog()
  const review = useGameReview()
  const viewer = api.users.me.useQuery().data
  const statsQuery = api.games.stats.useQuery()

  const input = {
    page: table.page,
    limit: table.limit,
    sortField: table.sortField ?? undefined,
    sortDirection: table.sortDirection ?? undefined,
    search: table.debouncedSearch || undefined,
  }
  const pendingQuery = api.games.getPendingGames.useQuery(input, {
    enabled: isPending,
    placeholderData: (previous) => previous,
  })
  const reviewedQuery = api.games.get.useQuery(
    { ...input, status: filters.status, listingFilter: 'all' },
    { enabled: !isPending, placeholderData: (previous) => previous },
  )
  const query = isPending ? pendingQuery : reviewedQuery
  const games: ReviewedGame[] | undefined = query.data?.games
  const sortSelect = useSortSelect(table, GameSortField.options)
  const selection = useSelection(
    [filters.status, table.page, table.sortField, table.sortDirection, table.debouncedSearch].join(
      '|',
    ),
  )
  const bulkApprove = api.games.bulkApproveGames.useMutation()
  const bulkReject = api.games.bulkRejectGames.useMutation()
  const [isBulkRunning, setIsBulkRunning] = useState(false)

  const router = useRouter()
  const canEdit = hasPermission(viewer?.permissions, PERMISSIONS.EDIT_GAMES)
  const queue = useReviewQueue({
    entries: games,
    pagination: query.data?.pagination,
    getTitle: (game) => game.title,
    send: async (game, decision) => {
      await review.submit(game, decision.status)
      return undefined
    },
    refresh: review.refresh,
    selection: isPending ? selection : undefined,
    onEdit: canEdit ? (game) => router.push(`${ADMIN_ROUTES.GAMES}/${game.id}`) : undefined,
  })
  const { openEntry } = queue

  async function decideSelected(isApproval: boolean) {
    const label = `${isApproval ? 'Approve' : 'Reject'} ${formatCountLabel('game', selection.ids.length)}`
    const titles = (games ?? [])
      .filter((game) => selection.ids.includes(game.id))
      .map((game) => game.title)
    const confirmed = await confirm({
      title: `${label}?`,
      description: titles.join(', '),
      confirmText: label,
      confirmVariant: isApproval ? undefined : 'danger',
    })
    if (!confirmed) return

    setIsBulkRunning(true)
    const mutation = isApproval ? bulkApprove : bulkReject
    const succeeded = await runWithToast(
      async () => (await mutation.mutateAsync({ gameIds: selection.ids })).message,
      `Failed to ${isApproval ? 'approve' : 'reject'} the selected games`,
    )
    await Promise.all([review.refresh(), utils.games.byId.invalidate()])
    setIsBulkRunning(false)
    if (succeeded) selection.set([])
  }

  const stats = statsQuery.data
  const { current } = openEntry

  return (
    <AdminPage
      title="Game approvals"
      isHeaderHiddenOnPhone={openEntry.openId !== null}
      facts={[
        { value: stats?.approved, label: 'approved' },
        { value: stats?.rejected, label: 'rejected' },
      ]}
      actions={
        <SegmentedControl
          label="Status"
          options={[
            {
              value: ApprovalStatus.PENDING,
              label: stats ? `Waiting ${stats.pending.toLocaleString('en')}` : 'Waiting',
            },
            { value: ApprovalStatus.APPROVED, label: 'Approved' },
            { value: ApprovalStatus.REJECTED, label: 'Rejected' },
          ]}
          value={filters.status}
          onChange={(status) => setFilter('status', status)}
        />
      }
    >
      <SplitList
        label="Games"
        backLabel="List"
        entries={queue.rows}
        leavingIds={queue.leavingIds}
        steps={queue.steps}
        query={query}
        pagination={query.data?.pagination}
        onPageChange={table.setPage}
        openEntry={openEntry}
        selection={isPending ? selection : undefined}
        empty={
          table.debouncedSearch
            ? { title: 'No games found', detail: 'Try another search.' }
            : EMPTY[filters.status]
        }
        toolbar={
          <>
            <FailedDecisions {...queue.failures} />
            <AdminToolbar
              search={{ value: table.search, onChange: table.setSearch, label: 'Search games' }}
            >
              <FilterSelect label="Sort" options={SORTS} {...sortSelect} />
            </AdminToolbar>
          </>
        }
        renderRow={(game) => ({
          title: game.title,
          detail: `${game.system.name}, ${game.submitter?.name ?? 'no user'}`,
          leading: <GameCover game={game} />,
          trailing: (
            <>
              {game.isErotic && <Badge variant="danger">18+</Badge>}
              {game.submittedAt && (
                <span className="text-sm text-soft">
                  <LocalizedDate date={game.submittedAt} format="timeAgo" />
                </span>
              )}
            </>
          ),
          problem: queue.getProblem(game.id),
        })}
        bulkBar={
          <>
            <ShortcutsLine isOn={queue.shortcuts.isOn} onToggle={queue.shortcuts.toggle} />
            <BulkBar
              selectedIds={selection.ids}
              pageIds={(games ?? []).map((game) => game.id)}
              onChange={selection.set}
              getUrl={(id) => `/games/${id}`}
            >
              <Button size="sm" onClick={() => void decideSelected(true)} isLoading={isBulkRunning}>
                Approve selected
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => void decideSelected(false)}
                disabled={isBulkRunning}
              >
                Reject selected
              </Button>
            </BulkBar>
          </>
        }
        detail={
          current && (
            <GameReviewCard key={current.id} game={current} canEdit={canEdit} bar={queue.bar} />
          )
        }
      />
    </AdminPage>
  )
}
