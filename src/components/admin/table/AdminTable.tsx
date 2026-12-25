import { type ReactNode } from 'react'
import { WIDE_QUERY } from '@/components/catalog/CatalogLayout'
import { useMediaQuery } from '@/hooks'
import { type UseAdminTableReturn } from '@/hooks/admin'
import { type AdminColumn, type AdminTitleColumn } from './admin-table.types'
import { AdminTableGrid } from './AdminTableGrid'
import { AdminTableRows } from './AdminTableRows'

export interface AdminTableProps<TRow> {
  /** Names the table for screen readers. */
  label: string
  titleColumn: AdminTitleColumn<TRow>
  /** The columns to show, in order. */
  columns: readonly AdminColumn<TRow>[]
  rows: readonly TRow[]
  getKey: (row: TRow) => string
  /** The items of the menu at the end of a row, or null for no menu. */
  renderMenu?: (row: TRow) => ReactNode
  getMenuLabel?: (row: TRow) => string
  sort?: Pick<UseAdminTableReturn<string>, 'sortField' | 'sortDirection' | 'handleSort'>
}

export function AdminTable<TRow>(props: AdminTableProps<TRow>) {
  const isWide = useMediaQuery(WIDE_QUERY)

  return isWide ? <AdminTableGrid {...props} /> : <AdminTableRows {...props} />
}
