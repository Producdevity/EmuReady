import { ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { type SortDirection } from '@/types/api'
import { Prisma } from '@orm'

interface Props {
  label: string
  /** Null when the table is sorted by another column. */
  direction: SortDirection | null
  onSort?: () => void
}

export function ReportColumnHeader(props: Props) {
  const { label, direction, onSort } = props
  const isAscending = direction === Prisma.SortOrder.asc
  const Arrow = isAscending ? ChevronUp : ChevronDown

  return (
    <th
      scope="col"
      aria-sort={direction ? (isAscending ? 'ascending' : 'descending') : undefined}
      className="min-w-0 text-left text-sm font-medium text-soft"
    >
      {onSort ? (
        <button
          type="button"
          onClick={onSort}
          className={cn(
            'flex cursor-pointer items-center gap-1 py-1 text-left hover:text-ink',
            direction && 'font-semibold text-ink',
          )}
        >
          {label}
          {direction && <Arrow aria-hidden className="size-3.5 shrink-0" />}
        </button>
      ) : (
        label
      )}
    </th>
  )
}
