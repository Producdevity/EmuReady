import { useState } from 'react'
import { SHARED_SORT_FIELDS } from '@/features/reports/approval/shared/report-review-query.schemas'
import { useAdminTable, useReviewRiskFilter } from '@/hooks/admin'
import { api } from '@/lib/api'
import { roleIncludesRole } from '@/utils/permission-system'
import { Prisma, Role } from '@orm'

export function usePendingReportsState<THardwareSortField extends string>(
  hardwareSortFields: readonly THardwareSortField[],
) {
  const table = useAdminTable({
    sortFields: [...SHARED_SORT_FIELDS, ...hardwareSortFields],
    defaultSortField: 'createdAt',
    defaultSortDirection: Prisma.SortOrder.asc,
  })
  const currentUserQuery = api.users.me.useQuery()
  const [selection, setSelection] = useState({ view: '', ids: [] as string[] })
  const reviewRiskFilter = useReviewRiskFilter({
    clearSelection: () => setSelection({ view: '', ids: [] }),
    resetPage: () => table.setPage(1),
  })
  // Bulk actions apply only to rows on screen, so a new page, search, sort or filter clears the selection.
  const view = [
    table.page,
    table.limit,
    table.sortField,
    table.sortDirection,
    table.debouncedSearch,
    reviewRiskFilter.riskFilter,
  ].join('|')
  const selectedIds = selection.view === view ? selection.ids : []

  function setSelectedIds(next: string[] | ((previous: string[]) => string[])) {
    setSelection({ view, ids: typeof next === 'function' ? next(selectedIds) : next })
  }

  return {
    currentUser: currentUserQuery.data,
    canAutoReject: roleIncludesRole(currentUserQuery.data?.role, Role.ADMIN),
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
