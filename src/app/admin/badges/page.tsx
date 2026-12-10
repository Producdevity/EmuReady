'use client'

import { Plus, Users } from 'lucide-react'
import { useState } from 'react'
import {
  AdminPageLayout,
  AdminTableContainer,
  AdminStatsDisplay,
  AdminSearchFilters,
  AdminTableNoResults,
} from '@/components/admin'
import {
  Button,
  Badge,
  Checkbox,
  Select,
  type SelectChoice,
  Pagination,
  SortableHeader,
  ColumnVisibilityControl,
  BulkActions,
  LoadingSpinner,
  ViewButton,
  EditButton,
  DeleteButton,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  useConfirmDialog,
  LocalizedDate,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import { useColumnVisibility, type ColumnDefinition } from '@/hooks'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import BadgeDetailsModal from './components/BadgeDetailsModal'
import BadgeModal from './components/BadgeModal'

type StatusFilter = 'all' | 'active' | 'inactive'

const STATUS_OPTIONS: SelectChoice<StatusFilter>[] = [
  { value: 'all', label: 'All Status' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

type BadgeSortField = 'name' | 'createdAt' | 'updatedAt'
type BadgeData = RouterOutput['badges']['get']['badges'][number]

const BADGE_COLUMNS: ColumnDefinition[] = [
  { key: 'badge', label: 'Badge', defaultVisible: true },
  { key: 'description', label: 'Description', defaultVisible: true },
  { key: 'assignments', label: 'Assignments', defaultVisible: true },
  { key: 'status', label: 'Status', defaultVisible: true },
  { key: 'creator', label: 'Creator', defaultVisible: true },
  { key: 'createdAt', label: 'Created', defaultVisible: true },
  { key: 'actions', label: 'Actions', alwaysVisible: true },
]

export default function AdminBadgesPage() {
  const [selectedBadgeId, setSelectedBadgeId] = useState<string | null>(null)
  const [selectedBadgeIds, setSelectedBadgeIds] = useState<string[]>([])
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false)
  const [editingBadge, setEditingBadge] = useState<BadgeData | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  const table = useAdminTable<BadgeSortField>({
    defaultLimit: 20,
    defaultSortField: 'createdAt',
    defaultSortDirection: 'desc',
  })

  const columnVisibility = useColumnVisibility(BADGE_COLUMNS, {
    storageKey: storageKeys.columnVisibility.adminBadges,
  })
  const confirm = useConfirmDialog()

  // Fetch badges
  const badgesQuery = api.badges.get.useQuery({
    limit: table.limit,
    page: table.page,
    search: table.search || undefined,
    isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
    sortField: table.sortField || 'createdAt',
    sortDirection: table.sortDirection || 'desc',
  })

  // Fetch stats
  const statsQuery = api.badges.stats.useQuery()

  // Mutations
  const deleteBadgeMutation = api.badges.delete.useMutation({
    onSuccess: () => {
      toast.success('Badge deleted successfully')
      handleRefresh()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete badge'))
    },
  })

  const handleRefresh = () => {
    badgesQuery.refetch().catch(console.error)
    statsQuery.refetch().catch(console.error)
  }

  const handleEditBadge = (badge: BadgeData) => {
    setEditingBadge(badge)
    setIsEditModalOpen(true)
  }

  const handleViewBadge = (badgeId: string) => {
    setSelectedBadgeId(badgeId)
    setIsDetailsModalOpen(true)
  }

  const handleDeleteBadge = async (badgeId: string) => {
    const confirmed = await confirm({
      title: 'Delete Badge',
      description: 'Are you sure you want to delete this badge? This action cannot be undone.',
      confirmText: 'Delete',
    })

    if (!confirmed) return

    await deleteBadgeMutation.mutateAsync({ id: badgeId })
  }

  const handleBulkDelete = async (badgeIds: string[]) => {
    const confirmed = await confirm({
      title: 'Delete Badges',
      description: `Are you sure you want to delete ${badgeIds.length} badge${
        badgeIds.length === 1 ? '' : 's'
      }? This action cannot be undone.`,
      confirmText: 'Delete All',
    })

    if (!confirmed) return

    // Using Promise.all for better performance when deleting multiple badges
    try {
      await Promise.all(badgeIds.map((badgeId) => deleteBadgeMutation.mutateAsync({ id: badgeId })))
      setSelectedBadgeIds([])
    } catch (error) {
      // Individual errors are handled by the mutation's onError callback
      console.error('Some deletions failed:', error)
    }
  }

  const handleSelectAllBadges = (selected: boolean) => {
    setSelectedBadgeIds(selected ? badges.map((b) => b.id) : [])
  }

  const handleSelectBadge = (badgeId: string, selected: boolean) => {
    setSelectedBadgeIds(
      selected ? (prev) => [...prev, badgeId] : (prev) => prev.filter((id) => id !== badgeId),
    )
  }

  const badges = badgesQuery.data?.badges || []
  const pagination = badgesQuery.data?.pagination
  const stats = statsQuery.data

  const userQuery = api.users.me.useQuery()
  const canManageBadges = hasPermission(userQuery.data?.permissions, PERMISSIONS.MANAGE_BADGES)

  return (
    <AdminPageLayout
      title="Badge Management"
      description="Manage user badges and assignments"
      headerActions={
        <>
          {canManageBadges && (
            <Button icon={Plus} onClick={() => setIsCreateModalOpen(true)}>
              Create Badge
            </Button>
          )}
          <ColumnVisibilityControl columns={BADGE_COLUMNS} columnVisibility={columnVisibility} />
        </>
      }
    >
      {/* Stats */}
      {stats && (
        <AdminStatsDisplay
          stats={[
            {
              label: 'Total Badges',
              value: stats.total,
              color: 'blue',
            },
            {
              label: 'Active',
              value: stats.active,
              color: 'green',
            },
            {
              label: 'Inactive',
              value: stats.inactive,
              color: 'gray',
            },
            {
              label: 'Total Assignments',
              value: stats.totalAssignments,
              color: 'purple',
            },
          ]}
          isLoading={statsQuery.isPending}
        />
      )}

      <AdminSearchFilters<BadgeSortField>
        table={table}
        searchPlaceholder="Search badges…"
        onClear={() => setStatusFilter('all')}
      >
        <Select
          label="Status"
          hideLabel
          options={STATUS_OPTIONS}
          value={statusFilter}
          onChange={setStatusFilter}
          className="w-full sm:w-44"
        />
      </AdminSearchFilters>

      {/* Bulk Actions */}
      {badges.length > 0 && (
        <BulkActions
          selectedIds={selectedBadgeIds}
          totalCount={badges.length}
          onSelectAll={handleSelectAllBadges}
          onClearSelection={() => setSelectedBadgeIds([])}
          actions={{
            delete: {
              label: 'Delete Selected',
              onAction: handleBulkDelete,
            },
          }}
        />
      )}

      {/* Table */}
      <AdminTableContainer>
        {badgesQuery.isPending ? (
          <LoadingSpinner text="Loading badges…" />
        ) : badges.length === 0 ? (
          <AdminTableNoResults
            hasQuery={!!table.search || statusFilter !== 'all'}
            queryTitle="No badges found matching your search."
            title="No badges created yet."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-gray-50 dark:bg-gray-700">
                  <tr>
                    <th className="px-6 py-3 text-left">
                      <Checkbox
                        aria-label="Select all badges"
                        checked={selectedBadgeIds.length === badges.length && badges.length > 0}
                        onChange={(e) => handleSelectAllBadges(e.target.checked)}
                      />
                    </th>
                    {columnVisibility.isColumnVisible('badge') && (
                      <SortableHeader
                        label="Badge"
                        field="name"
                        currentSortField={table.sortField}
                        currentSortDirection={table.sortDirection}
                        onSort={table.handleSort}
                        className="px-6 py-3 text-left"
                      />
                    )}
                    {columnVisibility.isColumnVisible('description') && (
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Description
                      </th>
                    )}
                    {columnVisibility.isColumnVisible('assignments') && (
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Assignments
                      </th>
                    )}
                    {columnVisibility.isColumnVisible('status') && (
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Status
                      </th>
                    )}
                    {columnVisibility.isColumnVisible('creator') && (
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Creator
                      </th>
                    )}
                    {columnVisibility.isColumnVisible('createdAt') && (
                      <SortableHeader
                        label="Created"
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
                  {badges.map((badge) => (
                    <tr key={badge.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-6 py-4">
                        <Checkbox
                          aria-label={`Select ${badge.name}`}
                          checked={selectedBadgeIds.includes(badge.id)}
                          onChange={(e) => handleSelectBadge(badge.id, e.target.checked)}
                        />
                      </td>
                      {columnVisibility.isColumnVisible('badge') && (
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold"
                              style={{ backgroundColor: badge.color }}
                            >
                              {badge.icon || badge.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="text-sm font-medium text-gray-900 dark:text-white">
                                {badge.name}
                              </div>
                              <div className="text-xs text-gray-500 dark:text-gray-400">
                                {badge.color}
                              </div>
                            </div>
                          </div>
                        </td>
                      )}
                      {columnVisibility.isColumnVisible('description') && (
                        <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                          {badge.description ? (
                            <Tooltip>
                              <TooltipTrigger>
                                <span className="line-clamp-2">
                                  {badge.description.length > 60
                                    ? `${badge.description.substring(0, 60)}…`
                                    : badge.description}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>{badge.description}</TooltipContent>
                            </Tooltip>
                          ) : (
                            <span className="text-gray-400">No description</span>
                          )}
                        </td>
                      )}
                      {columnVisibility.isColumnVisible('assignments') && (
                        <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                          <div className="flex items-center gap-1">
                            <Users className="w-4 h-4 text-gray-400" />
                            {badge._count.userBadges}
                          </div>
                        </td>
                      )}
                      {columnVisibility.isColumnVisible('status') && (
                        <td className="px-6 py-4">
                          <Badge variant={badge.isActive ? 'success' : 'default'}>
                            {badge.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                      )}
                      {columnVisibility.isColumnVisible('creator') && (
                        <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                          {badge.creator
                            ? badge.creator.name || badge.creator.email || 'Unknown'
                            : 'Deleted account'}
                        </td>
                      )}
                      {columnVisibility.isColumnVisible('createdAt') && (
                        <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                          <LocalizedDate date={badge.createdAt} format="date" />
                        </td>
                      )}
                      {columnVisibility.isColumnVisible('actions') && (
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <ViewButton
                              onClick={() => handleViewBadge(badge.id)}
                              title="View Badge Details"
                            />
                            {canManageBadges && (
                              <EditButton
                                onClick={() => handleEditBadge(badge)}
                                title="Edit Badge"
                              />
                            )}
                            {canManageBadges && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <DeleteButton
                                    onClick={() => handleDeleteBadge(badge.id)}
                                    disabled={badge._count.userBadges > 0}
                                    title="Delete Badge"
                                  />
                                </TooltipTrigger>
                                {badge._count.userBadges > 0 && (
                                  <TooltipContent>
                                    Cannot delete badge with active assignments
                                  </TooltipContent>
                                )}
                              </Tooltip>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination && pagination.pages > 1 && (
              <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700">
                <Pagination
                  page={table.page}
                  totalPages={pagination.pages}
                  totalItems={pagination.total}
                  itemsPerPage={table.limit}
                  onPageChange={table.setPage}
                />
              </div>
            )}
          </>
        )}
      </AdminTableContainer>

      {/* Modals */}
      {canManageBadges && (
        <BadgeModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={handleRefresh}
        />
      )}

      {canManageBadges && (
        <BadgeModal
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false)
            setEditingBadge(null)
          }}
          badge={editingBadge || undefined}
          onSuccess={handleRefresh}
        />
      )}

      <BadgeDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false)
          setSelectedBadgeId(null)
        }}
        badgeId={selectedBadgeId}
        onEdit={(badge) => {
          setEditingBadge(badge)
          setIsDetailsModalOpen(false)
          setIsEditModalOpen(true)
        }}
        onDelete={() => {
          setIsDetailsModalOpen(false)
          setSelectedBadgeId(null)
          handleRefresh()
        }}
      />
    </AdminPageLayout>
  )
}
