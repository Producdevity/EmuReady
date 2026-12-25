import { SHARED_SORT_FIELDS } from '@/features/reports/approval/shared/report-review-query.schemas'
import { useAdminTable, useSelection } from '@/hooks/admin'
import { api } from '@/lib/api'
import { REVIEW_RISK_FILTERS } from '@/schemas/submissionRisk'
import { roleIncludesRole } from '@/utils/permission-system'
import { Prisma, Role } from '@orm'

export function usePendingReportsState<THardwareSortField extends string>(
  hardwareSortFields: readonly THardwareSortField[],
) {
  const sortFields = [...SHARED_SORT_FIELDS, ...hardwareSortFields]
  const table = useAdminTable({
    sortFields,
    defaultSortField: 'createdAt',
    defaultSortDirection: Prisma.SortOrder.asc,
  })
  const currentUserQuery = api.users.me.useQuery()
  const isRiskOnly = table.additionalParams.risk === REVIEW_RISK_FILTERS.RISKY
  const riskFilter = isRiskOnly ? REVIEW_RISK_FILTERS.RISKY : REVIEW_RISK_FILTERS.ALL
  const selection = useSelection(
    [table.page, table.sortField, table.sortDirection, table.debouncedSearch, riskFilter].join('|'),
  )

  return {
    currentUser: currentUserQuery.data,
    canAutoReject: roleIncludesRole(currentUserQuery.data?.role, Role.ADMIN),
    table,
    sortFields,
    selection,
    isRiskOnly,
    setIsRiskOnly: (isRisky: boolean) =>
      table.setAdditionalParam('risk', isRisky ? REVIEW_RISK_FILTERS.RISKY : ''),
    queueInput: {
      page: table.page,
      limit: table.limit,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      search: table.debouncedSearch || undefined,
      riskFilter,
    },
  }
}

export type PendingReportsState<THardwareSortField extends string> = ReturnType<
  typeof usePendingReportsState<THardwareSortField>
>
