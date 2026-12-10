import { type ColumnDefinition, type UseColumnVisibilityReturn } from '@/hooks/useColumnVisibility'
import { Button } from './Button'
import { Checkbox } from './form'

interface Props {
  columns: ColumnDefinition[]
  columnVisibility: UseColumnVisibilityReturn
}

export function ColumnVisibilityOptions(props: Props) {
  return (
    <>
      <div className="flex shrink-0 gap-2 border-b border-gray-200 p-3 dark:border-gray-700">
        <Button
          variant="ghost"
          size="sm"
          onClick={props.columnVisibility.showAll}
          className="flex-1"
        >
          Show All
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={props.columnVisibility.hideAll}
          className="flex-1"
        >
          Hide All
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={props.columnVisibility.resetToDefaults}
          className="flex-1"
        >
          Reset
        </Button>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1">
        {props.columns.map((column) => (
          <li key={column.key}>
            <Checkbox
              className="flex w-full px-3 py-2 hover:bg-gray-50 has-disabled:opacity-60 dark:hover:bg-gray-700"
              label={
                <>
                  <span className="flex-1">{column.label}</span>
                  {column.alwaysVisible && (
                    <span className="text-xs text-gray-500 dark:text-gray-400">Always visible</span>
                  )}
                </>
              }
              checked={props.columnVisibility.isColumnVisible(column.key)}
              onChange={() => props.columnVisibility.toggleColumn(column.key)}
              disabled={column.alwaysVisible}
            />
          </li>
        ))}
      </ul>
    </>
  )
}
