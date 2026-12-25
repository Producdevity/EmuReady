import { Grid3x2 } from 'lucide-react'
import {
  Button,
  Checkbox,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SegmentedControl,
} from '@/components/ui'
import {
  isReportsPerPage,
  type ReportsPerPage,
} from '@/features/reports/browse/shared/address/list-address'
import { REPORTS_PER_PAGE_OPTIONS } from '@/features/reports/browse/shared/report-browse.schemas'
import { type UseColumnVisibilityReturn } from '@/hooks/useColumnVisibility'
import { MAX_COLUMNS, type ReportColumn } from './report-columns'

const PAGE_SIZES = REPORTS_PER_PAGE_OPTIONS.map((size) => ({
  value: String(size),
  label: String(size),
}))

interface Props {
  columns: ReportColumn[]
  visibility: Pick<UseColumnVisibilityReturn, 'isColumnVisible' | 'toggleColumn'>
  limit: ReportsPerPage
  onLimitChange: (limit: ReportsPerPage) => void
}

export function ColumnsMenu(props: Props) {
  const { columns, visibility } = props
  const choices = columns.filter((column) => !column.alwaysVisible)
  const shownCount = choices.filter((column) => visibility.isColumnVisible(column.key)).length
  const maxCount = MAX_COLUMNS - (columns.length - choices.length)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="secondary" icon={Grid3x2} className="data-[state=open]:text-accent">
          Columns
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Columns">
        <h2 className="mb-1.5 font-semibold">{`Columns, ${shownCount} of ${maxCount}`}</h2>
        <ul>
          {choices.map((column) => {
            const isShown = visibility.isColumnVisible(column.key)
            return (
              <li key={column.key}>
                <Checkbox
                  className="flex min-h-9.5 w-full gap-3 font-medium has-disabled:text-soft"
                  label={column.label}
                  checked={isShown}
                  disabled={!isShown && shownCount >= maxCount}
                  onChange={() => visibility.toggleColumn(column.key)}
                />
              </li>
            )
          })}
        </ul>
        <h2 className="mt-3.5 mb-2 font-semibold">Reports per page</h2>
        <SegmentedControl
          label="Reports per page"
          options={PAGE_SIZES}
          value={String(props.limit)}
          onChange={(value) => {
            const limit = Number(value)
            if (isReportsPerPage(limit)) props.onLimitChange(limit)
          }}
          className="grid w-full"
        />
      </PopoverContent>
    </Popover>
  )
}
