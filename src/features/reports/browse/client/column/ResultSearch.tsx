import { Search } from 'lucide-react'
import { Input } from '@/components/ui'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { MAX_SEARCH_LENGTH } from '@/features/reports/browse/shared/report-filters.schemas'

interface Props {
  controls: ReportFilterControls
  /** Says what it searches, such as "Search in these games". */
  label: string
}

export function ResultSearch(props: Props) {
  const { controls, label } = props
  const { filters } = controls

  return (
    <Input
      type="search"
      aria-label={label}
      placeholder={label}
      value={filters.search}
      maxLength={MAX_SEARCH_LENGTH}
      onChange={(event) => controls.changeGradually({ ...filters, search: event.target.value })}
      onBlur={controls.finishChange}
      onKeyDown={(event) => {
        if (event.key === 'Enter') controls.finishChange()
      }}
      leftIcon={<Search className="size-5" />}
      autoComplete="off"
      inputClassName="text-ellipsis"
    />
  )
}
