'use client'

import { Clock } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { isEmpty } from 'remeda'
import { confirmBulkApproval } from '@/app/admin/utils'
import {
  AdminErrorState,
  AdminPageLayout,
  AdminTableContainer,
  AdminNotificationBanner,
  AdminStatsDisplay,
  AdminSearchFilters,
  AdminTableNoResults,
  ReviewRiskAutoRejectPanel,
  ReviewRiskFilterButton,
  ReviewRiskIndicator,
} from '@/components/admin'
import {
  CompatibilityReportReviewDecision,
  CompatibilityReportReviewModalAdapter,
  useCompatibilityReportReviewDecisionModal,
} from '@/components/compatibility/review'
import { EmulatorIcon, SystemIcon } from '@/components/icons'
import {
  ApproveButton,
  BulkActions,
  ColumnVisibilityControl,
  DisplayToggleButton,
  LoadingSpinner,
  LocalizedDate,
  Pagination,
  RejectButton,
  SortableHeader,
  ViewButton,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  useConfirmDialog,
  ViewUserButton,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import {
  useEmulatorLogos,
  useLocalStorage,
  useColumnVisibility,
  type ColumnDefinition,
} from '@/hooks'
import { useAdminTable, useReviewRiskFilter } from '@/hooks/admin'
import analytics from '@/lib/analytics'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { BooleanPreferenceSchema } from '@/schemas/preferences'
import { type RouterOutput, type RouterInput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { hasRolePermission } from '@/utils/permissions'
import { formatCountLabel } from '@/utils/text'
import { Role } from '@orm'

type PendingListing = RouterOutput['listings']['getPending']['listings'][number]
type ApprovalSortField =
  | 'game.title'
  | 'game.system.name'
  | 'device'
  | 'emulator.name'
  | 'createdAt'
  | 'author.name'

const APPROVALS_COLUMNS: ColumnDefinition[] = [
  { key: 'game', label: 'Game', defaultVisible: true },
  { key: 'system', label: 'System', defaultVisible: true },
  { key: 'author', label: 'Author', defaultVisible: true },
  { key: 'device', label: 'Device', defaultVisible: true },
  { key: 'emulator', label: 'Emulator', defaultVisible: true },
  { key: 'submittedAt', label: 'Submitted', defaultVisible: false },
  { key: 'actions', label: 'Actions', alwaysVisible: true },
]

function formatOptionalCountLabel(word: string, count: number | undefined): string {
  return count === undefined ? 'Loading...' : formatCountLabel(word, count)
}

function getRejectButtonLabel(count: number): string {
  return `Reject ${count.toLocaleString()} Report${count === 1 ? '' : 's'}`
}

function AdminApprovalsPage() {
  const router = useRouter()

  const table = useAdminTable<ApprovalSortField>({
    defaultSortField: 'createdAt',
    defaultSortDirection: 'asc',
  })

  const columnVisibility = useColumnVisibility(APPROVALS_COLUMNS, {
    storageKey: storageKeys.columnVisibility.adminApprovals,
  })

  const [showSystemIcons, setShowSystemIcons, isSystemIconsHydrated] = useLocalStorage(
    storageKeys.showSystemIcons,
    true,
    BooleanPreferenceSchema,
  )

  const emulatorLogos = useEmulatorLogos()
  const [selectedListingIds, setSelectedListingIds] = useState<string[]>([])
  const reviewRiskFilter = useReviewRiskFilter({
    clearSelection: () => setSelectedListingIds([]),
    resetPage: () => table.setPage(1),
  })

  const currentUserQuery = api.users.me.useQuery()
  const canAutoRejectRiskyReports = hasRolePermission(currentUserQuery.data?.role, Role.ADMIN)
  const pendingListingsQuery = api.listings.getPending.useQuery({
    page: table.page,
    limit: table.limit,
    sortField: table.sortField ?? null,
    sortDirection: table.sortDirection ?? null,
    search: isEmpty(table.search) ? null : table.search,
    riskFilter: reviewRiskFilter.riskFilter,
  })
  const autoRejectRiskyPreviewQuery = api.listings.autoRejectRiskyListingsPreview.useQuery(
    undefined,
    {
      enabled: canAutoRejectRiskyReports && reviewRiskFilter.isRiskOnly,
    },
  )

  const gameStatsQuery = api.games.stats.useQuery()
  const listingStatsQuery = api.listings.stats.useQuery()

  const approvalModal = useCompatibilityReportReviewDecisionModal<PendingListing>()
  const confirm = useConfirmDialog()

  const utils = api.useUtils()

  const invalidateQueries = async () => {
    // Invalidate all related queries
    await Promise.all([
      pendingListingsQuery.refetch(),
      utils.listings.getProcessed.invalidate(),
      utils.listings.get.invalidate(),
      utils.listings.stats.invalidate(),
      utils.listings.autoRejectRiskyListingsPreview.invalidate(),
      utils.games.stats.invalidate(),
      // Force refetch the stats
      utils.listings.stats.refetch(),
      utils.games.stats.refetch(),
    ])
  }

  const approveMutation = api.listings.approveListing.useMutation({
    onSuccess: async (_result, variables) => {
      toast.success('Listing approved successfully!')

      analytics.admin.listingApproved({
        listingId: variables.listingId,
        adminId: currentUserQuery.data?.id ?? 'unknown',
        gameId: approvalModal.selectedReport?.game.id,
        systemId: approvalModal.selectedReport?.game.system.id,
      })

      await invalidateQueries()
      approvalModal.close()
    },
    onError: (err) => {
      console.error('Failed to approve listing:', err)
      toast.error(`Failed to approve listing: ${getErrorMessage(err)}`)
    },
  })

  const rejectMutation = api.listings.rejectListing.useMutation({
    onSuccess: async (_result, variables) => {
      toast.success('Listing rejected successfully!')

      analytics.admin.listingRejected({
        listingId: variables.listingId,
        adminId: currentUserQuery.data?.id ?? 'unknown',
        reason: variables.notes ?? undefined,
        gameId: approvalModal.selectedReport?.game.id,
        systemId: approvalModal.selectedReport?.game.system.id,
      })

      await invalidateQueries()
      approvalModal.close()
    },
    onError: (err) => {
      console.error('Failed to reject listing:', err)
      toast.error(`Failed to reject listing: ${getErrorMessage(err)}`)
    },
  })

  const bulkApproveMutation = api.listings.bulkApproveListing.useMutation({
    onSuccess: async (result, variables) => {
      toast.success(result.message)

      analytics.admin.bulkOperation({
        operation: 'approve',
        entityType: 'listing',
        count: variables.listingIds.length,
        adminId: currentUserQuery.data?.id ?? 'unknown',
      })

      await invalidateQueries()
      setSelectedListingIds([])
    },
    onError: async (err) => {
      logger.error('Failed to bulk approve listings:', err)
      toast.error(`Failed to bulk approve listings: ${getErrorMessage(err)}`)
      await invalidateQueries()
    },
  })

  const bulkRejectMutation = api.listings.bulkRejectListing.useMutation({
    onSuccess: async (result, variables) => {
      toast.success(result.message)

      analytics.admin.bulkOperation({
        operation: 'reject',
        entityType: 'listing',
        count: variables.listingIds.length,
        adminId: currentUserQuery.data?.id ?? 'unknown',
      })

      await invalidateQueries()
      setSelectedListingIds([])
    },
    onError: async (err) => {
      logger.error('Failed to bulk reject listings:', err)
      toast.error(`Failed to bulk reject listings: ${getErrorMessage(err)}`)
      await invalidateQueries()
    },
  })

  const autoRejectRiskyMutation = api.listings.autoRejectRiskyListings.useMutation({
    onSuccess: async (result) => {
      toast.success(result.message)

      if (result.rejectedCount > 0) {
        analytics.admin.bulkOperation({
          operation: 'reject',
          entityType: 'listing',
          count: result.rejectedCount,
          adminId: currentUserQuery.data?.id ?? 'unknown',
        })
      }

      await invalidateQueries()
      setSelectedListingIds([])
    },
    onError: (err) => {
      logger.error('Failed to auto-reject review-risk handheld reports:', err)
      toast.error(`Failed to auto-reject review-risk reports: ${getErrorMessage(err)}`)
    },
  })

  const handleBulkApprovalWithConfirmation = async (listingIds: string[]) => {
    const confirmed = await confirmBulkApproval(listings, listingIds, confirm, 'listings')
    if (!confirmed) return

    await bulkApproveMutation.mutateAsync({ listingIds })
    approvalModal.close()
  }

  const handleAutoRejectRiskyReports = async () => {
    if (autoRejectRiskyPreviewQuery.isError) {
      toast.error('Failed to load the auto-reject count. Please refresh and try again.')
      return
    }

    const eligibleCount = autoRejectRiskyPreviewQuery.data?.eligibleCount ?? 0
    if (eligibleCount === 0) {
      toast.warning('No handheld reports currently match the auto-reject rule.')
      return
    }

    const eligibleReportCount = formatCountLabel('handheld report', eligibleCount)
    const reviewRiskQueueCount = autoRejectRiskyPreviewQuery.data?.reviewRiskQueueCount
    const confirmed = await confirm({
      title: `Reject ${eligibleReportCount}?`,
      description: `This scans all pending handheld reports and rejects ${eligibleReportCount} with high author risk, or with high submission risk and at least one author risk signal. Rejection notes will be generated automatically.`,
      details: [
        { label: 'Will reject', value: eligibleReportCount, tone: 'danger' },
        { label: 'Scope', value: 'All pending handheld reports' },
        {
          label: 'All pending review-risk queue',
          value: formatOptionalCountLabel('handheld report', reviewRiskQueueCount),
        },
        { label: 'Rule', value: 'High author risk, or high submission risk + author risk signal' },
      ],
      confirmText: getRejectButtonLabel(eligibleCount),
      cancelText: 'Cancel',
      confirmVariant: 'danger',
    })
    if (!confirmed) return

    await autoRejectRiskyMutation.mutateAsync()
  }

  const handleSelectAll = (selected: boolean) => {
    setSelectedListingIds(selected ? listings.map((l) => l.id) : [])
  }

  const handleSelectListing = (listingId: string, selected: boolean) => {
    setSelectedListingIds((prev) =>
      selected ? [...prev, listingId] : prev.filter((id) => id !== listingId),
    )
  }

  const handleApprovalSubmit = () => {
    if (!approvalModal.selectedReport || !approvalModal.decision) return
    if (approvalModal.decision === CompatibilityReportReviewDecision.APPROVED) {
      return approveMutation.mutate({
        listingId: approvalModal.selectedReport.id,
      } satisfies RouterInput['listings']['approveListing'])
    }
    if (approvalModal.decision === CompatibilityReportReviewDecision.REJECTED) {
      return rejectMutation.mutate({
        listingId: approvalModal.selectedReport.id,
        notes: approvalModal.notes || null,
      } satisfies RouterInput['listings']['rejectListing'])
    }
  }

  if (pendingListingsQuery.error) {
    return (
      <AdminErrorState
        message={`Error loading pending listings: ${pendingListingsQuery.error.message}`}
        onRetry={() => {
          void pendingListingsQuery.refetch()
        }}
      />
    )
  }

  const listings = pendingListingsQuery.data?.listings ?? []
  const pagination = pendingListingsQuery.data?.pagination

  return (
    <AdminPageLayout
      title="Listing Approvals"
      description="Review and approve or reject pending listing submissions"
      headerActions={
        <>
          <DisplayToggleButton
            showLogos={showSystemIcons}
            onToggle={() => setShowSystemIcons(!showSystemIcons)}
            isHydrated={isSystemIconsHydrated}
            logoLabel="Show System Icons"
            nameLabel="Show System Names"
          />
          <DisplayToggleButton
            showLogos={emulatorLogos.showEmulatorLogos}
            onToggle={emulatorLogos.toggleEmulatorLogos}
            isHydrated={emulatorLogos.isHydrated}
            logoLabel="Show Emulator Logos"
            nameLabel="Show Emulator Names"
          />
          <ColumnVisibilityControl
            columns={APPROVALS_COLUMNS}
            columnVisibility={columnVisibility}
          />
        </>
      }
    >
      <AdminStatsDisplay
        stats={[
          {
            label: 'Total',
            value: listingStatsQuery.data?.total,
            color: 'blue',
          },
          {
            label: 'Pending',
            value: listingStatsQuery.data?.pending,
            color: 'yellow',
          },
          {
            label: 'Approved',
            value: listingStatsQuery.data?.approved,
            color: 'green',
          },
          {
            label: 'Rejected',
            value: listingStatsQuery.data?.rejected,
            color: 'red',
          },
        ]}
        isLoading={listingStatsQuery.isPending}
      />

      {gameStatsQuery.data && gameStatsQuery.data.pending > 0 && (
        <AdminNotificationBanner
          type="warning"
          title="Pending Games Awaiting Approval"
          message={`There ${gameStatsQuery.data.pending === 1 ? 'is' : 'are'} ${gameStatsQuery.data.pending} game${gameStatsQuery.data.pending === 1 ? '' : 's'} waiting for admin approval.`}
          actionLabel="Review Games"
          actionUrl="/admin/games/approvals"
        />
      )}

      <AdminSearchFilters<ApprovalSortField> table={table} searchPlaceholder="Search listings...">
        <ReviewRiskFilterButton
          isActive={reviewRiskFilter.isRiskOnly}
          onToggle={reviewRiskFilter.toggleRiskFilter}
        />
      </AdminSearchFilters>

      {canAutoRejectRiskyReports && reviewRiskFilter.isRiskOnly && (
        <ReviewRiskAutoRejectPanel
          reportLabel="handheld"
          eligibleCount={autoRejectRiskyPreviewQuery.data?.eligibleCount}
          reviewRiskQueueCount={autoRejectRiskyPreviewQuery.data?.reviewRiskQueueCount}
          isCountLoading={autoRejectRiskyPreviewQuery.isPending}
          hasCountError={autoRejectRiskyPreviewQuery.isError}
          isSubmitting={autoRejectRiskyMutation.isPending}
          onAutoReject={() => {
            void handleAutoRejectRiskyReports()
          }}
        />
      )}

      {/* Bulk Actions */}
      {listings.length > 0 && (
        <BulkActions
          selectedIds={selectedListingIds}
          totalCount={listings.length}
          onSelectAll={handleSelectAll}
          onClearSelection={() => setSelectedListingIds([])}
          actions={{
            openInTabs: {
              label: 'Open in Tabs',
              getUrl: (id) => `/listings/${id}`,
            },
            approve: {
              label: 'Approve Selected',
              onAction: handleBulkApprovalWithConfirmation,
            },
            reject: {
              label: 'Reject Selected',
              onAction: async (listingIds, notes) => {
                await bulkRejectMutation.mutateAsync({ listingIds, notes })
              },
            },
          }}
        />
      )}

      {/* Listings Table */}
      <AdminTableContainer>
        {pendingListingsQuery.isPending ? (
          <LoadingSpinner text="Loading pending listings..." />
        ) : listings.length === 0 ? (
          <AdminTableNoResults
            icon={Clock}
            hasQuery={!!table.search || reviewRiskFilter.isRiskOnly}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-6 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={selectedListingIds.length === listings.length && listings.length > 0}
                      onChange={(ev) => handleSelectAll(ev.target.checked)}
                      className="rounded border-gray-300"
                    />
                  </th>
                  {columnVisibility.isColumnVisible('game') && (
                    <SortableHeader
                      label="Game"
                      field="game.title"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('system') && (
                    <SortableHeader
                      label="System"
                      field="game.system.name"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('author') && (
                    <SortableHeader
                      label="Author"
                      field="author.name"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('device') && (
                    <SortableHeader
                      label="Device"
                      field="device"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('emulator') && (
                    <SortableHeader
                      label="Emulator"
                      field="emulator.name"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('submittedAt') && (
                    <SortableHeader
                      label="Submitted"
                      field="createdAt"
                      currentSortField={table.sortField}
                      currentSortDirection={table.sortDirection}
                      onSort={table.handleSort}
                      className="px-6 py-3 text-left"
                    />
                  )}
                  {columnVisibility.isColumnVisible('actions') && (
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {listings.map((listing: PendingListing) => (
                  <tr key={listing.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4">
                      <input
                        type="checkbox"
                        checked={selectedListingIds.includes(listing.id)}
                        onChange={(e) => handleSelectListing(listing.id, e.target.checked)}
                        className="rounded border-gray-300"
                      />
                    </td>
                    {columnVisibility.isColumnVisible('game') && (
                      <td className="px-6 py-4">
                        <Link
                          href={`/listings/${listing.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {listing.game.title}
                        </Link>
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('system') && (
                      <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                        {isSystemIconsHydrated && showSystemIcons && listing.game.system?.key ? (
                          <div className="flex items-center gap-2">
                            <SystemIcon
                              name={listing.game.system.name}
                              systemKey={listing.game.system.key}
                              size="md"
                            />
                          </div>
                        ) : (
                          listing.game.system.name
                        )}
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('author') && (
                      <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                        <div className="flex items-center gap-2">
                          <span>
                            {listing.author ? (
                              <Link
                                href={`/admin/users?userId=${listing.author.id}`}
                                className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors duration-200"
                                title="View user details"
                              >
                                {listing.author.name || 'Unknown'}
                              </Link>
                            ) : (
                              'Anonymous'
                            )}
                          </span>
                          <ReviewRiskIndicator
                            authorRiskProfile={listing.authorRiskProfile}
                            submissionRiskProfile={listing.submissionRiskProfile}
                            size="sm"
                            onInvestigate={(authorId) =>
                              router.push(`/admin/users?userId=${authorId}&tab=reports`)
                            }
                          />
                        </div>
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('device') && (
                      <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                        {listing.device.brand.name} {listing.device.modelName}
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('emulator') && (
                      <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                        <EmulatorIcon
                          name={listing.emulator.name}
                          logo={listing.emulator.logo}
                          showLogo={emulatorLogos.isHydrated && emulatorLogos.showEmulatorLogos}
                          size="sm"
                        />
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('submittedAt') && (
                      <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
                        <Tooltip>
                          <TooltipTrigger>
                            <span className="cursor-help">
                              <LocalizedDate date={listing.createdAt} format="timeAgo" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            <LocalizedDate date={listing.createdAt} format="dateTime" />
                          </TooltipContent>
                        </Tooltip>
                      </td>
                    )}
                    {columnVisibility.isColumnVisible('actions') && (
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {hasPermission(
                            currentUserQuery.data?.permissions,
                            PERMISSIONS.APPROVE_LISTINGS,
                          ) && (
                            <ApproveButton
                              title="Approve Listing"
                              onClick={() =>
                                approvalModal.open(
                                  listing,
                                  CompatibilityReportReviewDecision.APPROVED,
                                )
                              }
                              disabled={approveMutation.isPending}
                            />
                          )}
                          {hasPermission(
                            currentUserQuery.data?.permissions,
                            PERMISSIONS.APPROVE_LISTINGS,
                          ) && (
                            <RejectButton
                              title="Reject Listing"
                              onClick={() =>
                                approvalModal.open(
                                  listing,
                                  CompatibilityReportReviewDecision.REJECTED,
                                )
                              }
                              disabled={rejectMutation.isPending}
                            />
                          )}
                          {listing.author &&
                            hasPermission(
                              currentUserQuery.data?.permissions,
                              PERMISSIONS.MANAGE_USERS,
                            ) && (
                              <ViewUserButton
                                title="View User Details"
                                href={`/admin/users?userId=${listing.author.id}`}
                              />
                            )}
                          <ViewButton title="View Details" href={`/listings/${listing.id}`} />
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminTableContainer>

      {pagination && pagination.pages > 1 && (
        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700">
          <Pagination
            page={table.page}
            totalPages={pagination.pages}
            totalItems={pagination.total}
            itemsPerPage={pagination.limit}
            onPageChange={table.setPage}
          />
        </div>
      )}

      {approvalModal.isOpen && approvalModal.selectedReport && approvalModal.decision && (
        <CompatibilityReportReviewModalAdapter
          isOpen={approvalModal.isOpen}
          onClose={approvalModal.close}
          decision={approvalModal.decision}
          reportLabel="Listing"
          report={approvalModal.selectedReport}
          rejectionNotes={approvalModal.notes}
          onRejectionNotesChange={approvalModal.setNotes}
          onSubmit={handleApprovalSubmit}
          isSubmitting={approveMutation.isPending || rejectMutation.isPending}
        />
      )}
    </AdminPageLayout>
  )
}

export default AdminApprovalsPage
