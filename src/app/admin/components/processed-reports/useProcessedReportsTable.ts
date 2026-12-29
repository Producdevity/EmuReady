import * as z from 'zod'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { ApprovalStatus } from '@orm'

const FiltersSchema = z.object({
  status: z
    .union([z.literal(ApprovalStatus.APPROVED), z.literal(ApprovalStatus.REJECTED), z.literal('')])
    .catch(''),
})

export function useProcessedReportsTable<TSortField extends string>(
  sortFields: readonly TSortField[],
  defaultSortField: NoInfer<TSortField>,
) {
  const table = useAdminTable({
    sortFields,
    defaultLimit: 20,
    defaultSortField,
    defaultSortDirection: 'desc',
  })
  const { status } = useAdminFilters(table, FiltersSchema).filters

  return {
    table,
    status,
    input: {
      page: table.page,
      limit: table.limit,
      filterStatus: status || null,
      search: table.debouncedSearch || null,
      sortField: table.sortField,
      sortDirection: table.sortDirection,
    },
  }
}
