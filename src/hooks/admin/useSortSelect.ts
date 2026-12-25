import { Prisma } from '@orm'
import { type UseAdminTableReturn } from './useAdminTable'

/** Connects a select with choices such as `title:asc` to the sorting of a table. */
export function useSortSelect<TSortField extends string>(
  table: Pick<
    UseAdminTableReturn<TSortField>,
    'sortField' | 'sortDirection' | 'setSortField' | 'setSortDirection'
  >,
  sortFields: readonly TSortField[],
) {
  return {
    value: `${table.sortField}:${table.sortDirection}`,
    onChange: (value: string) => {
      const [field, direction] = value.split(':')
      table.setSortField(sortFields.find((other) => other === field) ?? null)
      table.setSortDirection(direction === 'desc' ? Prisma.SortOrder.desc : Prisma.SortOrder.asc)
    },
  }
}
