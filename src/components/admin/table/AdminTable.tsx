import { type ReactNode } from 'react'
import { WIDE_QUERY } from '@/data/breakpoints'
import { useMediaQuery } from '@/hooks'
import { type UseAdminTableReturn } from '@/hooks/admin'
import { type AdminColumn, type AdminTitleColumn } from './admin-table.types'
import { AdminTableGrid } from './AdminTableGrid'
import { AdminTableRows } from './AdminTableRows'

export interface AdminTableProps<TRow> {
  label: string
  titleColumn: AdminTitleColumn<TRow>
  columns: readonly AdminColumn<TRow>[]
  rows: readonly TRow[]
  getKey: (row: TRow) => string
  renderMenu?: (row: TRow) => ReactNode
  getMenuLabel?: (row: TRow) => string
  sort?: Pick<UseAdminTableReturn<string>, 'sortField' | 'sortDirection' | 'handleSort'>
}

export function AdminTable<TRow>(props: AdminTableProps<TRow>) {
  const isWide = useMediaQuery(WIDE_QUERY)

  return isWide ? <AdminTableGrid {...props} /> : <AdminTableRows {...props} />
}
