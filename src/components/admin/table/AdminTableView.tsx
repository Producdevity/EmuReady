import { type ReactNode, useMemo } from 'react'
import { type AdminListQuery, type AdminPagination } from '@/components/admin/admin-list.types'
import { AdminListView } from '@/components/admin/AdminListView'
import { AdminToolbar } from '@/components/admin/AdminToolbar'
import { Button, ColumnVisibilityControl } from '@/components/ui'
import { useColumnVisibility } from '@/hooks'
import { type UseAdminTableReturn } from '@/hooks/admin'
import { type AdminColumn } from './admin-table.types'
import { AdminSortSelect } from './AdminSortSelect'
import { AdminTable, type AdminTableProps } from './AdminTable'

interface Props<TRow> extends Omit<AdminTableProps<TRow>, 'columns' | 'rows' | 'sort'> {
  table: Omit<UseAdminTableReturn<string>, 'setSortField'>
  columns: AdminColumn<TRow>[]
  /** Remembers the chosen columns. Without it the columns are fixed. */
  columnsStorageKey?: string
  searchLabel?: string
  filters?: ReactNode
  /** Offers to undo the search and every filter. */
  clear?: { isActive: boolean; onClear: () => void }
  /** Stands between the filters and the table. */
  notice?: ReactNode
  rows: readonly TRow[] | undefined
  query: AdminListQuery
  pagination?: AdminPagination
  empty: { title: string; detail?: string }
}

export function AdminTableView<TRow>(props: Props<TRow>) {
  const { table } = props
  const definitions = useMemo(
    () =>
      props.columns.map((column) => ({
        key: column.key,
        label: column.label,
        defaultVisible: !column.isOptional,
      })),
    [props.columns],
  )
  const visibility = useColumnVisibility(definitions, { storageKey: props.columnsStorageKey })

  return (
    <>
      <AdminToolbar
        search={
          props.searchLabel
            ? { value: table.search, onChange: table.setSearch, label: props.searchLabel }
            : undefined
        }
      >
        {props.filters}
        <AdminSortSelect columns={[props.titleColumn, ...props.columns]} sort={table} />
        {props.clear?.isActive && (
          <Button variant="ghost" onClick={props.clear.onClear}>
            Clear filters
          </Button>
        )}
        {props.columnsStorageKey && (
          <ColumnVisibilityControl
            columns={definitions}
            columnVisibility={visibility}
            className="h-11.5 rounded-control max-desk:hidden"
          />
        )}
      </AdminToolbar>
      {props.notice}
      <AdminListView
        rows={props.rows}
        query={props.query}
        pagination={props.pagination}
        onPageChange={(page) => {
          table.setPage(page)
          window.scrollTo({ top: 0 })
        }}
        empty={props.empty}
        skeletonRows={8}
      >
        {(rows) => (
          <AdminTable
            label={props.label}
            titleColumn={props.titleColumn}
            columns={props.columns.filter((column) => visibility.isColumnVisible(column.key))}
            rows={rows}
            getKey={props.getKey}
            renderMenu={props.renderMenu}
            getMenuLabel={props.getMenuLabel}
            sort={table}
          />
        )}
      </AdminListView>
    </>
  )
}
