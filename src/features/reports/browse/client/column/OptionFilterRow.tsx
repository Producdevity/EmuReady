import { type ActiveGroup } from '@/features/reports/browse/client/filters/active-filters'
import { joinNames } from '@/features/reports/browse/client/filters/filter-text'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import {
  type FilterPanelId,
  type FilterPanels,
} from '@/features/reports/browse/client/panels/useFilterPanels'
import { type ReportFilters } from '@/features/reports/browse/shared/report-filters.schemas'
import { type SelectableFilter } from '@/lib/analytics/filterAnalytics'
import { FilterRow } from './FilterRow'

interface Props {
  controls: ReportFilterControls
  panels: FilterPanels
  groups: ActiveGroup[]
  panel: FilterPanelId
  name: string
  /** How many options have reports. */
  total: number | undefined
  isSet: boolean
  cleared: ReportFilters
  event: SelectableFilter
}

export function OptionFilterRow(props: Props) {
  const { controls, panels, panel, isSet, total } = props
  const names = props.groups.find((group) => group.id === panel)?.values.map((value) => value.label)
  const isNamePending = isSet && !names && controls.names.isPending

  return (
    <FilterRow
      name={props.name}
      value={isSet ? joinNames(names ?? []) : `All ${total?.toLocaleString('en') ?? ''}`}
      isPending={isNamePending}
      isSet={isSet}
      isOpen={panels.panel === panel}
      onOpen={() => panels.togglePanel(panel)}
      onClear={() => controls.change(props.cleared, { name: props.event, labels: [] })}
    />
  )
}
