import { ArrowDown, ArrowUp } from 'lucide-react'
import { type AdminTableProps } from './AdminTable'

interface Props {
  column: { label: string; sortField?: string }
  sort: AdminTableProps<unknown>['sort']
}

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

export function AdminColumnHeader(props: Props) {
  const { column, sort } = props
  const { sortField } = column

  if (!sort || !sortField) {
    return (
      <th scope="col" className="text-left text-sm font-medium text-soft">
        {column.label}
      </th>
    )
  }

  const direction = sort.sortField === sortField ? sort.sortDirection : null
  const Arrow = direction === 'desc' ? ArrowDown : ArrowUp

  return (
    <th
      scope="col"
      aria-sort={direction ? ARIA_SORT[direction] : undefined}
      className="min-w-0 text-left"
    >
      <button
        type="button"
        onClick={() => sort.handleSort(sortField)}
        className={
          direction
            ? 'inline-flex min-h-9 cursor-pointer items-center gap-1 text-left text-sm font-semibold text-accent'
            : 'group inline-flex min-h-9 cursor-pointer items-center gap-1 text-left text-sm font-medium text-soft hover:text-ink'
        }
      >
        {column.label}
        <Arrow
          aria-hidden
          className={
            direction
              ? 'size-3.5'
              : 'size-3.5 opacity-0 group-hover:opacity-60 group-focus-visible:opacity-60'
          }
        />
      </button>
    </th>
  )
}
