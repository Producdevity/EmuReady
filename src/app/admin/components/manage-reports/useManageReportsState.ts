'use client'

import { useSearchParams } from 'next/navigation'
import { z } from 'zod'
import { ADMIN_LIST_SORT_FIELDS } from '@/features/reports/approval/shared/report-review-query.schemas'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { ApprovalStatus, Prisma } from '@orm'

/** Deleted reports keep their approval status, so this is a filter and not a status. */
export const DELETED_FILTER = 'DELETED'

const ManagedStatusFilterSchema = z.union([
  z.enum(ApprovalStatus),
  z.literal(DELETED_FILTER),
  z.literal(''),
])

export type ManagedStatusFilter = z.output<typeof ManagedStatusFilterSchema>

const FiltersSchema = z.object({
  status: ManagedStatusFilterSchema.catch(''),
  systemId: z.string().catch(''),
  emulatorId: z.string().catch(''),
})

export type ManagedReportSortField<THardware extends string> =
  (typeof ADMIN_LIST_SORT_FIELDS)[number] | THardware

export function useManageReportsState<THardware extends string>(
  hardwareSortFields: readonly THardware[],
) {
  const isDeletedInUrl = useSearchParams().get('status') === DELETED_FILTER
  const table = useAdminTable<ManagedReportSortField<THardware>>({
    sortFields: [...ADMIN_LIST_SORT_FIELDS, ...hardwareSortFields],
    defaultLimit: 20,
    defaultSortField: isDeletedInUrl ? 'deletedAt' : 'createdAt',
    defaultSortDirection: Prisma.SortOrder.desc,
  })
  const filterState = useAdminFilters(table, FiltersSchema)
  const userQuery = api.users.me.useQuery()
  const { status } = filterState.filters
  const isShowingDeleted = status === DELETED_FILTER

  function sortByNewest(isDeleted: boolean) {
    table.setSortField(isDeleted ? 'deletedAt' : 'createdAt')
    table.setSortDirection(Prisma.SortOrder.desc)
  }

  function setStatus(next: ManagedStatusFilter) {
    filterState.setFilter('status', next)
    const isDeleted = next === DELETED_FILTER
    if (isDeleted !== isShowingDeleted) sortByNewest(isDeleted)
  }

  return {
    table,
    filters: filterState.filters,
    isShowingDeleted,
    setStatus,
    setFilter: filterState.setFilter,
    clearFilters: () => {
      filterState.clearAll()
      if (isShowingDeleted) sortByNewest(false)
    },
    viewerId: userQuery.data?.id,
    permissions: userQuery.data?.permissions,
    queryInput: {
      page: table.page,
      limit: table.limit,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      search: table.debouncedSearch || undefined,
      statusFilter: status === DELETED_FILTER ? undefined : status || undefined,
      deletedOnly: isShowingDeleted,
      systemFilter: filterState.filters.systemId || undefined,
      emulatorFilter: filterState.filters.emulatorId || undefined,
    },
  }
}

export type ManageReportsState<THardware extends string> = ReturnType<
  typeof useManageReportsState<THardware>
>
