'use client'

import { useRouter } from 'next/navigation'
import * as z from 'zod'
import { GameCover } from '@/app/admin/components/GameCover'
import {
  FailedDecisions,
  isApproval,
  type ReviewDecision,
  type ReviewedGame,
  ShortcutsLine,
  useDecisionQueues,
  usePendingCount,
  useReviewQueue,
} from '@/app/admin/components/queue'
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
import { SENT_WHEN_PAGE_CLOSES } from '@/lib/request-context'
import { isTRPCNotFoundError } from '@/lib/trpc-client-errors'
import { GameSortField } from '@/schemas/game'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { formatCountLabel } from '@/utils/text'
import { ApprovalStatus, Prisma } from '@orm'
import { GameReviewCard } from './components/GameReviewCard'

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

const getTitle = (game: ReviewedGame) => game.title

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
  const server = utils.client.games
  const decisions = useDecisionQueues().games
  const router = useRouter()
  const canEdit = hasPermission(viewer?.permissions, PERMISSIONS.EDIT_GAMES)

  async function send(selected: readonly ReviewedGame[], decision: ReviewDecision) {
    const [game, ...others] = selected
    if (!game) return undefined
    if (others.length > 0) {
      const input = { gameIds: selected.map((entry) => entry.id) }
      const decidedCount = isApproval(decision)
        ? (await server.bulkApproveGames.mutate(input, SENT_WHEN_PAGE_CLOSES)).approvedCount
        : (await server.bulkRejectGames.mutate(input, SENT_WHEN_PAGE_CLOSES)).rejectedCount
      const skippedCount = selected.length - decidedCount
      return skippedCount > 0
        ? `${formatCountLabel('game', skippedCount)} already decided before.`
        : undefined
    }
    if (game.status === ApprovalStatus.PENDING) {
      await server.approveGame.mutate(
        { id: game.id, status: decision.status },
        SENT_WHEN_PAGE_CLOSES,
      )
    } else {
      await server.updateStatus.mutate(
        { gameId: game.id, newStatus: decision.status },
        SENT_WHEN_PAGE_CLOSES,
      )
    }
    return undefined
  }

  const queue = useReviewQueue({
    queue: decisions,
    entries: games,
    pagination: query.data?.pagination,
    dataUpdatedAt: query.dataUpdatedAt,
    onPageChange: table.setPage,
    noun: 'game',
    getTitle,
    send,
    getStatus: (game) =>
      server.byId.query({ id: game.id }).then(
        (found) => found.status,
        (error: unknown) => {
          if (isTRPCNotFoundError(error)) return null
          throw error
        },
      ),
    refresh: review.refresh,
    selection,
    canSelect: isPending,
    onEdit: canEdit ? (game) => router.push(`${ADMIN_ROUTES.GAMES}/${game.id}`) : undefined,
  })
  const { openEntry } = queue

  async function decideSelected(status: ReviewDecision['status']) {
    const isApproving = status === ApprovalStatus.APPROVED
    const label = `${isApproving ? 'Approve' : 'Reject'} ${formatCountLabel('game', selection.ids.length)}`
    const titles = (games ?? [])
      .filter((game) => selection.ids.includes(game.id))
      .map((game) => game.title)
    const confirmed = await confirm({
      title: `${label}?`,
      description: titles.join(', '),
      confirmText: label,
    })
    if (confirmed) queue.decideSelected({ status })
  }

  const stats = statsQuery.data
  const pending = usePendingCount(decisions, {
    count: stats?.pending,
    dataUpdatedAt: statsQuery.dataUpdatedAt,
  })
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
              label: pending === undefined ? 'Waiting' : `Waiting ${pending.toLocaleString('en')}`,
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
          queue.nextPage ??
          (table.debouncedSearch
            ? { title: 'No games found', detail: 'Try another search.' }
            : EMPTY[filters.status])
        }
        toolbar={
          <>
            <FailedDecisions {...queue.failures} noun="game" getTitle={getTitle} />
            <AdminToolbar
              search={{ value: table.search, onChange: table.setSearch, label: 'Search games' }}
            >
              <FilterSelect label="Sort" options={SORTS} {...sortSelect} />
            </AdminToolbar>
          </>
        }
        renderRow={(game) => ({
          title: game.title,
          detail: (
            <>
              {`${game.system.name}, ${game.submitter?.name ?? 'no user'}`}
              {game.submittedAt && (
                <span className="sm:hidden">
                  {', '}
                  <LocalizedDate date={game.submittedAt} format="timeAgo" />
                </span>
              )}
            </>
          ),
          leading: <GameCover game={game} />,
          trailing: (
            <>
              {game.isErotic && <Badge variant="danger">18+</Badge>}
              {game.submittedAt && (
                <span className="text-sm text-soft max-sm:hidden">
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
              <Button size="sm" onClick={() => void decideSelected(ApprovalStatus.APPROVED)}>
                Approve selected
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => void decideSelected(ApprovalStatus.REJECTED)}
              >
                Reject selected
              </Button>
            </BulkBar>
          </>
        }
        detail={
          current && (
            <>
              {!queue.isCurrentFailed && (
                <FailedDecisions
                  {...queue.failures}
                  noun="game"
                  getTitle={getTitle}
                  className="desk:hidden"
                />
              )}
              <GameReviewCard key={current.id} game={current} canEdit={canEdit} bar={queue.bar} />
            </>
          )
        }
      />
    </AdminPage>
  )
}
