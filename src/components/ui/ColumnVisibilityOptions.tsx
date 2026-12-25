import { type ColumnDefinition, type UseColumnVisibilityReturn } from '@/hooks/useColumnVisibility'
import { Button } from './Button'
import { Checkbox } from './form'

interface Props {
  columns: ColumnDefinition[]
  columnVisibility: UseColumnVisibilityReturn
}

export function ColumnVisibilityOptions(props: Props) {
  const { columns, columnVisibility } = props

  return (
    <>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {columns.map((column) => (
          <li key={column.key}>
            <Checkbox
              className="flex min-h-9.5 w-full gap-3 font-medium has-disabled:text-soft"
              label={column.label}
              checked={columnVisibility.isColumnVisible(column.key)}
              onChange={() => columnVisibility.toggleColumn(column.key)}
              disabled={column.alwaysVisible}
            />
          </li>
        ))}
      </ul>
      <div className="mt-2 grid shrink-0 grid-cols-3 gap-1">
        <Button variant="ghost" size="sm" onClick={columnVisibility.showAll}>
          Show all
        </Button>
        <Button variant="ghost" size="sm" onClick={columnVisibility.hideAll}>
          Hide all
        </Button>
        <Button variant="ghost" size="sm" onClick={columnVisibility.resetToDefaults}>
          Reset
        </Button>
      </div>
    </>
  )
}
