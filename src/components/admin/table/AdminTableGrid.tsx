import { AdminColumnHeader } from './AdminColumnHeader'
import { AdminRowMenu } from './AdminRowMenu'
import { AdminRowTitleCell } from './AdminRowTitleCell'
import { type AdminTableProps } from './AdminTable'
import { getTableLayout } from './table-layout'

export function AdminTableGrid<TRow>(props: AdminTableProps<TRow>) {
  const hasMenu = Boolean(props.renderMenu)
  const headers = [props.titleColumn, ...props.columns]
  const layout = getTableLayout(headers, hasMenu)

  return (
    <div className="-m-1 overflow-x-auto p-1">
      <table className="block text-[0.9375rem]" style={{ minWidth: layout.minWidth }}>
        <caption className="sr-only">{props.label}</caption>
        <thead className="block">
          <tr className="grid min-h-10 items-center px-4 desk:px-5" style={layout.row}>
            {headers.map((column) => (
              <AdminColumnHeader key={column.key} column={column} sort={props.sort} />
            ))}
            {hasMenu && (
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="block inset-lines rounded-list bg-surface">
          {props.rows.map((row) => (
            <tr
              key={props.getKey(row)}
              className="grid min-h-16.5 items-center px-4 py-2 desk:px-5 first:rounded-t-[inherit] last:rounded-b-[inherit] hover:bg-accent/5"
              style={layout.row}
            >
              <td className="min-w-0">
                <AdminRowTitleCell title={props.titleColumn.getTitle(row)} />
              </td>
              {props.columns.map((column) => (
                <td key={column.key} className="min-w-0 wrap-anywhere">
                  {column.render(row)}
                </td>
              ))}
              {hasMenu && (
                <td className="justify-self-end">
                  <AdminRowMenu
                    label={props.getMenuLabel?.(row) ?? 'More'}
                    items={props.renderMenu?.(row)}
                  />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
