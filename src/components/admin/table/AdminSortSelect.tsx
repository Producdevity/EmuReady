import { ArrowDownWideNarrow, ArrowUpNarrowWide } from 'lucide-react'
import { Button, FilterSelect } from '@/components/ui'
import { type UseAdminTableReturn } from '@/hooks/admin'
import { Prisma } from '@orm'

interface Props {
  columns: readonly { label: string; sortField?: string }[]
  sort: Pick<
    UseAdminTableReturn<string>,
    'sortField' | 'sortDirection' | 'handleSort' | 'setSortDirection'
  >
}

/** Sorting on a phone, where the table has no column headers. */
export function AdminSortSelect(props: Props) {
  const options = props.columns.flatMap((column) =>
    column.sortField ? [{ value: column.sortField, label: column.label }] : [],
  )
  if (options.length < 2) return null

  const isDescending = props.sort.sortDirection === Prisma.SortOrder.desc

  return (
    <div className="flex min-w-0 flex-[1_1_13rem] gap-2 desk:hidden">
      <FilterSelect
        label="Sort"
        options={[{ value: '', label: 'Default' }, ...options].filter(
          (option) => option.value || !props.sort.sortField,
        )}
        value={props.sort.sortField ?? ''}
        onChange={props.sort.handleSort}
        className="flex-1"
      />
      {props.sort.sortField && (
        <Button
          variant="secondary"
          size="icon"
          icon={isDescending ? ArrowDownWideNarrow : ArrowUpNarrowWide}
          aria-label={isDescending ? 'Sort ascending' : 'Sort descending'}
          onClick={() =>
            props.sort.setSortDirection(isDescending ? Prisma.SortOrder.asc : Prisma.SortOrder.desc)
          }
        />
      )}
    </div>
  )
}
