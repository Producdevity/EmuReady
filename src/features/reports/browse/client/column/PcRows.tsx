import { type ActiveGroup } from '@/features/reports/browse/client/filters/active-filters'
import { memoryText } from '@/features/reports/browse/client/filters/filter-text'
import { type FilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { type FilterPanels } from '@/features/reports/browse/client/panels/useFilterPanels'
import { withoutOptions } from '@/features/reports/browse/shared/filter-edits'
import { joinNames } from '@/utils/text'
import { FilterRow } from './FilterRow'
import { FilterSwitch } from './FilterSwitch'
import { OptionFilterRow } from './OptionFilterRow'

interface Props {
  controls: ReportFilterControls
  summary: FilterSummary
  panels: FilterPanels
  groups: ActiveGroup[]
}

export function PcRows(props: Props) {
  const { controls, summary, panels } = props
  const { filters, myGraphics, isMineOn } = controls
  if (filters.type !== 'pc') return null

  const memory = memoryText(filters)

  return (
    <>
      <OptionFilterRow
        {...props}
        panel="gpuIds"
        name="Graphics card"
        total={summary.optionTotals?.gpuIds}
        isSet={filters.gpuIds.length > 0}
        cleared={withoutOptions(filters, 'gpuIds')}
        event="gpu"
      />
      {myGraphics.length > 0 && (
        <FilterSwitch
          label="My PC"
          detail={isMineOn ? null : joinNames(myGraphics.map((card) => card.name))}
          checked={isMineOn}
          onChange={controls.toggleMine}
        />
      )}
      <OptionFilterRow
        {...props}
        panel="cpuIds"
        name="Processor"
        total={summary.optionTotals?.cpuIds}
        isSet={filters.cpuIds.length > 0}
        cleared={withoutOptions(filters, 'cpuIds')}
        event="cpu"
      />
      <FilterRow
        name="Memory"
        value={memory === null ? 'Any amount' : memory}
        isSet={memory !== null}
        isOpen={panels.panel === 'memory'}
        onOpen={(row) => panels.togglePanel('memory', row)}
        onClear={() =>
          controls.change(
            { ...filters, minMemory: null, maxMemory: null },
            { name: 'memory', labels: [] },
          )
        }
      />
      <OptionFilterRow
        {...props}
        panel="os"
        name="Operating system"
        total={summary.optionTotals?.os}
        isSet={filters.os.length > 0}
        cleared={withoutOptions(filters, 'os')}
        event="os"
      />
    </>
  )
}
