import { useState } from 'react'
import { useAdminTable, useReviewRiskFilter } from '@/hooks/admin'
import { api } from '@/lib/api'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm'

export type PendingReportSortField<THardwareSortField extends string> =
  | 'game.title'
  | 'game.system.name'
  | 'emulator.name'
  | 'author.name'
  | 'createdAt'
  | THardwareSortField

export function usePendingReportsState<THardwareSortField extends string>() {
  const table = useAdminTable<PendingReportSortField<THardwareSortField>>({
    defaultSortField: 'createdAt',
    defaultSortDirection: 'asc',
  })
  const currentUserQuery = api.users.me.useQuery()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const reviewRiskFilter = useReviewRiskFilter({
    clearSelection: () => setSelectedIds([]),
    resetPage: () => table.setPage(1),
  })

  return {
    currentUser: currentUserQuery.data,
    canAutoReject: hasRolePermission(currentUserQuery.data?.role, Role.ADMIN),
    table,
    selectedIds,
    setSelectedIds,
    reviewRiskFilter,
    queueInput: {
      page: table.page,
      limit: table.limit,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      search: table.debouncedSearch || undefined,
      riskFilter: reviewRiskFilter.riskFilter,
    },
  }
}

export type PendingReportsState<THardwareSortField extends string> = ReturnType<
  typeof usePendingReportsState<THardwareSortField>
>
