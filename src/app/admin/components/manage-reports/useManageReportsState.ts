'use client'

import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { ApprovalStatus, Prisma } from '@orm'

const STATUSES: readonly string[] = Object.values(ApprovalStatus)

function isApprovalStatus(value: string): value is ApprovalStatus {
  return STATUSES.includes(value)
}

const FILTERS = {
  status: {
    parse: (value: string): ApprovalStatus | '' => (isApprovalStatus(value) ? value : ''),
    serialize: (value: ApprovalStatus | '') => value,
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
  | 'status'

export function useManageReportsState<THardware extends string>() {
  const table = useAdminTable<ManagedReportSortField<THardware>>({
    defaultLimit: 20,
    defaultSortField: 'createdAt',
    defaultSortDirection: Prisma.SortOrder.desc,
  })
  const filterState = useAdminFilters<{
    status: ApprovalStatus | ''
    systemId: string
    emulatorId: string
  }>(table, FILTERS)
  const userQuery = api.users.me.useQuery()

  return {
    table,
    filters: filterState.filters,
    setFilter: filterState.setFilter,
    clearFilters: filterState.clearAll,
    permissions: userQuery.data?.permissions,
    queryInput: {
      page: table.page,
      limit: table.limit,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      search: table.debouncedSearch || undefined,
      statusFilter: filterState.filters.status || undefined,
      systemFilter: filterState.filters.systemId || undefined,
      emulatorFilter: filterState.filters.emulatorId || undefined,
    },
  }
}

export type ManageReportsState<THardware extends string> = ReturnType<
  typeof useManageReportsState<THardware>
>
