'use client'

import {
  AlertTriangle,
  Ban,
  Eye,
  RotateCcw,
  Search,
  Shield,
  ThumbsDown,
  ThumbsUp,
  TrendingDown,
} from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { AdminTableContainer } from '@/components/admin'
import {
  Autocomplete,
  Badge,
  Button,
  ColumnVisibilityControl,
  LoadingSpinner,
  LocalizedDate,
  Pagination,
  Select,
  type SelectChoice,
  SortableHeader,
  severityBadgeVariant,
  useConfirmDialog,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import { type UserOption, useUserOptions } from '@/features/users/client/hooks/useUserOptions'
import { useAdminTable } from '@/hooks/admin'
import { useColumnVisibility, type ColumnDefinition } from '@/hooks/useColumnVisibility'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { formatCountLabel } from '@/utils/text'
import VoteStatCard from './VoteStatCard'

type VoteSortField = 'createdAt' | 'value' | 'listingTitle'
type VoteTypeFilter = 'all' | 'up' | 'down'
type ReportTypeFilter = 'all' | 'handheld' | 'pc'

const VOTE_TYPES: SelectChoice<VoteTypeFilter>[] = [
  { value: 'all', label: 'All votes' },
  { value: 'up', label: 'Upvotes' },
  { value: 'down', label: 'Downvotes' },
]

const REPORT_TYPES: SelectChoice<ReportTypeFilter>[] = [
  { value: 'all', label: 'All reports' },
  { value: 'handheld', label: 'Handheld' },
  { value: 'pc', label: 'PC' },
]

const VOTE_COLUMNS: ColumnDefinition[] = [
  { key: 'listing', label: 'Report', defaultVisible: true, alwaysVisible: true },
  { key: 'type', label: 'Type', defaultVisible: true },
  { key: 'vote', label: 'Vote', defaultVisible: true },
  { key: 'author', label: 'Author', defaultVisible: true },
  { key: 'date', label: 'Date', defaultVisible: true },
  { key: 'status', label: 'Status', defaultVisible: true },
]

function VoterSection() {
  const userOptions = useUserOptions()
  const [selectedUser, setSelectedUser] = useState<UserOption | null>(null)
  const [voteTypeFilter, setVoteTypeFilter] = useState<VoteTypeFilter>('all')
  const [reportTypeFilter, setReportTypeFilter] = useState<ReportTypeFilter>('all')
  const confirm = useConfirmDialog()

  const table = useAdminTable<VoteSortField>({
    defaultLimit: 25,
    defaultSortField: 'createdAt',
    defaultSortDirection: 'desc',
    enableUrlState: false,
  })

  const columnVisibility = useColumnVisibility(VOTE_COLUMNS, {
    storageKey: storageKeys.columnVisibility.adminVoteInvestigation,
  })

  const patternsQuery = api.voteInvestigation.analyzePatterns.useQuery(
    { userId: selectedUser?.id ?? '' },
    { enabled: !!selectedUser },
  )

  const votesQuery = api.voteInvestigation.getUserVotes.useQuery(
    {
      userId: selectedUser?.id ?? '',
      page: table.page,
      limit: table.limit,
      sortField: table.sortField ?? 'createdAt',
      sortDirection: (table.sortDirection as 'asc' | 'desc') ?? 'desc',
      voteType: voteTypeFilter,
      listingType: reportTypeFilter,
      includeNullified: true,
    },
    { enabled: !!selectedUser },
  )

  const nullifyMutation = api.voteInvestigation.nullifyVotes.useMutation({
    onSuccess: (result) => {
      const total =
        result.handheldVotesNullified +
        result.pcVotesNullified +
        result.commentVotesNullified +
        result.pcCommentVotesNullified
      toast.success(
        `Nullified ${total} votes, recalculated ${formatCountLabel('report', result.listingsRecalculated)}`,
      )
      void patternsQuery.refetch()
      void votesQuery.refetch()
    },
    onError: (err) => toast.error(`Failed to nullify votes: ${getErrorMessage(err)}`),
  })

  const restoreMutation = api.voteInvestigation.restoreVotes.useMutation({
    onSuccess: (result) => {
      const total =
        result.handheldVotesRestored +
        result.pcVotesRestored +
        result.commentVotesRestored +
        result.pcCommentVotesRestored
      toast.success(
        `Restored ${total} votes, recalculated ${formatCountLabel('report', result.listingsRecalculated)}`,
      )
      void patternsQuery.refetch()
      void votesQuery.refetch()
    },
    onError: (err) => toast.error(`Failed to restore votes: ${getErrorMessage(err)}`),
  })

  const handleNullify = async () => {
    if (!selectedUser || !patternsQuery.data) return
    const confirmed = await confirm({
      title: 'Nullify All Votes',
      description: `This will nullify ${patternsQuery.data.summary.totalVotes} active votes by ${selectedUser.name}, recalculate all affected report scores, and reverse trust impacts. This action can be undone with "Restore Votes".`,
      confirmText: 'Nullify Votes',
    })
    if (!confirmed) return
    nullifyMutation.mutate({
      userId: selectedUser.id,
      reason: 'Vote manipulation investigation',
      includeCommentVotes: true,
    })
  }

  const handleRestore = async () => {
    if (!selectedUser) return
    const confirmed = await confirm({
      title: 'Restore Nullified Votes',
      description: `This will restore all previously nullified votes by ${selectedUser.name}, recalculate report scores, and re-apply trust impacts.`,
      confirmText: 'Restore Votes',
    })
    if (!confirmed) return
    restoreMutation.mutate({
      userId: selectedUser.id,
      reason: 'Vote restoration after investigation',
    })
  }

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
        <Eye className="w-5 h-5" />
        Investigate a user&apos;s votes
      </h2>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Autocomplete
          aria-label="User"
          className="min-w-0 flex-1"
          options={userOptions}
          value={selectedUser?.id}
          onChange={(_, option) => {
            setSelectedUser(option)
            table.setPage(1)
          }}
          placeholder="Search users by name or email..."
          leftIcon={<Search className="size-5" />}
        />
        {selectedUser && (
          <Button asChild variant="outline" icon={Ban}>
            <Link href={`${ADMIN_ROUTES.USER_BANS}?userId=${selectedUser.id}`}>Ban user</Link>
          </Button>
        )}
      </div>

      {/* Pattern Analysis */}
      {selectedUser && patternsQuery.isLoading && (
        <div className="flex justify-center py-8">
          <LoadingSpinner />
        </div>
      )}

      {selectedUser && patternsQuery.data && (
        <div className="space-y-4">
          {/* Flags */}
          {patternsQuery.data.flags.length > 0 && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <div className="flex items-start gap-2 mb-2">
                <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                <h3 className="font-medium text-red-800 dark:text-red-200">
                  Suspicious Patterns Detected
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {patternsQuery.data.flags.map((flag, i) => (
                  <Badge key={i} variant={severityBadgeVariant[flag.severity]} size="sm">
                    {flag.description}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Summary Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <VoteStatCard label="Total Votes" value={patternsQuery.data.summary.totalVotes} />
            <VoteStatCard
              label="Upvotes"
              value={patternsQuery.data.summary.upvotes}
              icon={<ThumbsUp className="w-4 h-4 text-green-500" />}
            />
            <VoteStatCard
              label="Downvotes"
              value={patternsQuery.data.summary.downvotes}
              icon={<ThumbsDown className="w-4 h-4 text-red-500" />}
            />
            <VoteStatCard
              label="Downvote %"
              value={`${patternsQuery.data.summary.downvotePercentage}%`}
              icon={<TrendingDown className="w-4 h-4 text-orange-500" />}
            />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <VoteStatCard label="Last 24h" value={patternsQuery.data.summary.votesLast24h} />
            <VoteStatCard label="Last 7d" value={patternsQuery.data.summary.votesLast7d} />
            <VoteStatCard label="Avg/Day" value={patternsQuery.data.summary.averageVotesPerDay} />
          </div>

          {/* Targeted Authors */}
          {patternsQuery.data.targetedAuthors.length > 0 && (
            <div>
              <h3 className="font-medium text-gray-900 dark:text-white mb-2">Targeted Authors</h3>
              <div className="border dark:border-gray-700 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-800">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium text-gray-600 dark:text-gray-300">
                        Author
                      </th>
                      <th className="px-4 py-2 text-right font-medium text-gray-600 dark:text-gray-300">
                        Votes
                      </th>
                      <th className="px-4 py-2 text-right font-medium text-gray-600 dark:text-gray-300">
                        Downvotes
                      </th>
                      <th className="px-4 py-2 text-right font-medium text-gray-600 dark:text-gray-300">
                        Concentration
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {patternsQuery.data.targetedAuthors.slice(0, 10).map((author) => (
                      <tr
                        key={author.authorId}
                        className="hover:bg-gray-50 dark:hover:bg-gray-800/50"
                      >
                        <td className="px-4 py-2 text-gray-900 dark:text-white">
                          {author.authorName ?? 'Unknown'}
                        </td>
                        <td className="px-4 py-2 text-right text-gray-600 dark:text-gray-400">
                          {author.totalVotes}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <span
                            className={
                              author.downvotes > 0
                                ? 'text-red-600 dark:text-red-400 font-medium'
                                : 'text-gray-600 dark:text-gray-400'
                            }
                          >
                            {author.downvotes}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right text-gray-600 dark:text-gray-400">
                          {author.concentration}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            {patternsQuery.data.summary.totalVotes > 0 && (
              <Button
                variant="danger"
                icon={Shield}
                onClick={handleNullify}
                isLoading={nullifyMutation.isPending}
                disabled={nullifyMutation.isPending || restoreMutation.isPending}
              >
                Nullify All Votes ({patternsQuery.data.summary.totalVotes})
              </Button>
            )}
            <Button
              variant="outline"
              icon={RotateCcw}
              onClick={handleRestore}
              isLoading={restoreMutation.isPending}
              disabled={nullifyMutation.isPending || restoreMutation.isPending}
            >
              Restore Nullified Votes
            </Button>
          </div>
        </div>
      )}

      {/* Vote Table */}
      {selectedUser && votesQuery.data && (
        <div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
            <h3 className="font-medium text-gray-900 dark:text-white">
              Vote History ({votesQuery.data.pagination.total})
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                label="Votes"
                hideLabel
                size="sm"
                className="w-36"
                options={VOTE_TYPES}
                value={voteTypeFilter}
                onChange={(value) => {
                  setVoteTypeFilter(value)
                  table.setPage(1)
                }}
              />
              <Select
                label="Report type"
                hideLabel
                size="sm"
                className="w-36"
                options={REPORT_TYPES}
                value={reportTypeFilter}
                onChange={(value) => {
                  setReportTypeFilter(value)
                  table.setPage(1)
                }}
              />
              <ColumnVisibilityControl columns={VOTE_COLUMNS} columnVisibility={columnVisibility} />
            </div>
          </div>

          <AdminTableContainer>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800">
                <tr>
                  {columnVisibility.isColumnVisible('listing') && (
                    <SortableHeader
                      label="Report"
                      field="listingTitle"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-4 py-2 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('type') && (
                    <th className="px-4 py-2 text-center font-medium text-gray-600 dark:text-gray-300">
                      Type
                    </th>
                  )}
                  {columnVisibility.isColumnVisible('vote') && (
                    <SortableHeader
                      label="Vote"
                      field="value"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-4 py-2 text-center"
                    />
                  )}
                  {columnVisibility.isColumnVisible('author') && (
                    <th className="px-4 py-2 text-left font-medium text-gray-600 dark:text-gray-300">
                      Author
                    </th>
                  )}
                  {columnVisibility.isColumnVisible('date') && (
                    <SortableHeader
                      label="Date"
                      field="createdAt"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-4 py-2 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('status') && (
                    <th className="px-4 py-2 text-center font-medium text-gray-600 dark:text-gray-300">
                      Status
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {votesQuery.data.items.map((vote) => (
                  <tr
                    key={vote.id}
                    className={`hover:bg-gray-50 dark:hover:bg-gray-800/50 ${vote.nullifiedAt ? 'opacity-50' : ''}`}
                  >
                    {columnVisibility.isColumnVisible('listing') && (
                      <td className="px-4 py-2 text-gray-900 dark:text-white max-w-[200px] truncate">
                        {vote.listingTitle}
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('type') && (
                      <td className="px-4 py-2 text-center">
                        <Badge variant={vote.type === 'handheld' ? 'default' : 'info'}>
                          {vote.type}
                        </Badge>
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('vote') && (
                      <td className="px-4 py-2 text-center">
                        {vote.value ? (
                          <ThumbsUp className="w-4 h-4 text-green-500 inline" />
                        ) : (
                          <ThumbsDown className="w-4 h-4 text-red-500 inline" />
                        )}
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('author') && (
                      <td className="px-4 py-2 text-gray-600 dark:text-gray-400">
                        {vote.authorName ?? 'Unknown'}
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('date') && (
                      <td className="px-4 py-2 text-gray-600 dark:text-gray-400">
                        <LocalizedDate date={vote.createdAt} format="dateTime" />
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('status') && (
                      <td className="px-4 py-2 text-center">
                        {vote.nullifiedAt ? (
                          <Badge variant="danger">Nullified</Badge>
                        ) : (
                          <Badge variant="success">Active</Badge>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </AdminTableContainer>
          {votesQuery.data.pagination.pages > 1 && (
            <div className="mt-4">
              <Pagination
                page={table.page}
                totalPages={votesQuery.data.pagination.pages}
                onPageChange={table.setPage}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default VoterSection
