import { Fragment } from 'react'
import { List } from '@/components/ui'
import { AdminRowMenu } from './AdminRowMenu'
import { AdminRowTitleCell } from './AdminRowTitleCell'
import { type AdminTableProps } from './AdminTable'

/** The table on a phone. Every column that has no place in a row stays on the wide table. */
export function AdminTableRows<TRow>(props: AdminTableProps<TRow>) {
  const detailColumns = props.columns.filter((column) => column.inRow === 'detail')
  const trailingColumns = props.columns.filter((column) => column.inRow === 'trailing')

  return (
    <List surface="flat" aria-label={props.label}>
      {props.rows.map((row) => {
        const title = props.titleColumn.getTitle(row)
        const details = [
          { key: 'title', content: title.detail },
          ...detailColumns.map((column) => ({ key: column.key, content: column.render(row) })),
        ].filter((detail) => Boolean(detail.content))

        return (
          <li
            key={props.getKey(row)}
            className="flex min-h-16 items-center gap-2.5 py-2.5 pr-2 pl-4 large-text:flex-wrap large-text:justify-end"
          >
            <div className="min-w-0 flex-1 large-text:basis-full">
              <AdminRowTitleCell
                title={{
                  ...title,
                  detail:
                    details.length > 0 &&
                    details.map((detail, index) => (
                      <Fragment key={detail.key}>
                        {index > 0 && <span>{', '}</span>}
                        {detail.content}
                      </Fragment>
                    )),
                }}
              />
            </div>
            {trailingColumns.map((column) => (
              <div key={column.key} className="shrink-0 text-right large-text:shrink">
                {column.render(row)}
              </div>
            ))}
            {props.renderMenu && (
              <AdminRowMenu
                label={props.getMenuLabel?.(row) ?? 'More'}
                items={props.renderMenu(row)}
              />
            )}
          </li>
        )
      })}
    </List>
  )
}
