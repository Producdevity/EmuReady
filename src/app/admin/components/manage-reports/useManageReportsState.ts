'use client'

import { useSearchParams } from 'next/navigation'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { ApprovalStatus, Prisma } from '@orm'

/** Deleted reports keep their approval status, so this is a filter and not a status. */
export const DELETED_FILTER = 'DELETED'

export type ManagedStatusFilter = ApprovalStatus | typeof DELETED_FILTER | ''

const STATUS_FILTERS: readonly string[] = [...Object.values(ApprovalStatus), DELETED_FILTER]

function isStatusFilter(value: string): value is ManagedStatusFilter {
  return STATUS_FILTERS.includes(value)
}

const FILTERS = {
  status: {
    parse: (value: string): ManagedStatusFilter => (isStatusFilter(value) ? value : ''),
    serialize: (value: ManagedStatusFilter) => value,
    defaultValue: '' as const,
  },
  systemId: {
    parse: (value: string) => value,
    serialize: (value: string) => value,
    defaultValue: '',
  },
  emulatorId: {
    parse: (value: string) => value,
    serialize: (value: string) => value,
    defaultValue: '',
  },
}

export type ManagedReportSortField<THardware extends string> =
  | THardware
  | 'game.title'
  | 'game.system.name'
  | 'emulator.name'
  | 'performance.rank'
  | 'author.name'
  | 'createdAt'
  | 'deletedAt'
  | 'status'

export function useManageReportsState<THardware extends string>() {
  const isDeletedInUrl = useSearchParams().get('status') === DELETED_FILTER
  const table = useAdminTable<ManagedReportSortField<THardware>>({
    defaultLimit: 20,
    defaultSortField: isDeletedInUrl ? 'deletedAt' : 'createdAt',
    defaultSortDirection: Prisma.SortOrder.desc,
  })
  const filterState = useAdminFilters<{
    status: ManagedStatusFilter
    systemId: string
    emulatorId: string
  }>(table, FILTERS)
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
