import { Button } from '@/components/ui'
import { memoryText } from '@/features/reports/browse/client/filters/filter-text'
import { type FilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { type PcFilters } from '@/features/reports/browse/shared/report-filters.schemas'
import { panelHeadingClassName } from './panel-classes'
import { PanelError } from './PanelError'
import { PanelFrame } from './PanelFrame'
import { PanelSkeleton } from './PanelSkeleton'

interface Props {
  controls: ReportFilterControls
  summary: FilterSummary
  onClose: () => void
}

export function MemoryPanel(props: Props) {
  const { controls, summary } = props
  const { filters } = controls
  if (filters.type !== 'pc') return null

  function choose(range: Pick<PcFilters, 'minMemory' | 'maxMemory'>) {
    const label = memoryText(range)
    controls.change(
      { ...controls.filters, ...range },
      { name: 'memory', labels: label ? [label] : [] },
    )
  }

  function chooseLowest(size: number, current: PcFilters) {
    const minMemory = current.minMemory === size ? null : size
    const isPastHighest =
      minMemory !== null && current.maxMemory !== null && minMemory > current.maxMemory
    choose({ minMemory, maxMemory: isPastHighest ? null : current.maxMemory })
  }

  function chooseHighest(size: number, current: PcFilters) {
    const maxMemory = current.maxMemory === size ? null : size
    const isPastLowest =
      maxMemory !== null && current.minMemory !== null && maxMemory < current.minMemory
    choose({ minMemory: isPastLowest ? null : current.minMemory, maxMemory })
  }

  function renderSizes(title: string, chosen: number | null, onChoose: (size: number) => void) {
    return (
      <section aria-label={title}>
        <h3 className={panelHeadingClassName}>{title}</h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-3 px-4 pt-1 pb-3 desk:px-5">
          {summary.memorySizes?.map((size) => (
            <Button
              key={size}
              variant="secondary"
              size="sm"
              aria-pressed={size === chosen}
              onClick={() => onChoose(size)}
              className="h-11.5 px-2"
            >
              {`${size} GB`}
            </Button>
          ))}
        </div>
      </section>
    )
  }

  function renderBody(current: PcFilters) {
    if (summary.hasTotalsError)
      return <PanelError subject="Memory sizes" onRetry={summary.retryTotals} />
    if (!summary.memorySizes) return <PanelSkeleton />
    return (
      <>
        {renderSizes('At least', current.minMemory, (size) => chooseLowest(size, current))}
        {renderSizes('At most', current.maxMemory, (size) => chooseHighest(size, current))}
      </>
    )
  }

  return (
    <PanelFrame title="Memory" onClose={props.onClose}>
      {renderBody(filters)}
    </PanelFrame>
  )
}
