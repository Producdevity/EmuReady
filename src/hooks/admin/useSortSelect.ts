import { type UseAdminTableReturn } from './useAdminTable'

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
      table.setSortDirection(direction === 'desc' ? 'desc' : 'asc')
    },
  }
}
