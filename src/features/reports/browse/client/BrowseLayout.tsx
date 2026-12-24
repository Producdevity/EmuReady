import { SlidersHorizontal } from 'lucide-react'
import { type ReactNode } from 'react'
import { WIDE_QUERY } from '@/components/catalog/CatalogLayout'
import { Button } from '@/components/ui'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'
import { FilterColumn, type FilterColumnProps } from './column/FilterColumn'
import { FilterPanel } from './panels/FilterPanel'
import { FilterChips } from './sheet/FilterChips'
import { FilterSheet } from './sheet/FilterSheet'

interface Props extends Omit<FilterColumnProps, 'children'> {
  title: ReactNode
  /** Switches of one list in the filter column. */
  filterSwitches?: ReactNode
  /** Controls of the results: beside the title on a wide screen, beside "Filters" on a phone. */
  wideControls: ReactNode
  phoneControls: ReactNode
  /** The button that closes the sheet, such as "Show 216 games". */
  showLabel: string
  onClear: () => void
  children: ReactNode
}

/** Filters in a column beside the results, or in a sheet on a phone. */
export function BrowseLayout(props: Props) {
  const { controls, summary, panels } = props
  const isWide = useMediaQuery(WIDE_QUERY)
  const hasPanel = isWide && panels.panel !== null

  const column = (
    <FilterColumn
      controls={controls}
      summary={summary}
      panels={panels}
      searchLabel={props.searchLabel}
      hidesSystem={props.hidesSystem}
    >
      {props.filterSwitches}
    </FilterColumn>
  )
  const panel = panels.panel && (
    <FilterPanel
      panel={panels.panel}
      controls={controls}
      summary={summary}
      onClose={panels.closePanel}
    />
  )

  return (
    <div className="page-width grid items-start gap-6.5 pt-6 pb-8 desk:grid-cols-[20rem_minmax(0,1fr)] desk:pt-5.5 xl:grid-cols-[20.75rem_minmax(0,1fr)] xl:gap-9">
      <aside
        aria-label="Filters"
        className="sticky top-(--header-height) -mx-1.5 max-h-[calc(100dvh-var(--header-height))] scrollbar-hide overflow-y-auto px-1.5 pt-1.5 pb-6 max-desk:hidden"
      >
        {column}
      </aside>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 desk:min-h-12.5">
          <h1 aria-live="polite" className="text-title max-desk:basis-full desk:mr-auto">
            {props.title}
          </h1>
          {controls.activeCount > 1 && (
            <Button variant="link" onClick={props.onClear} className="px-2 max-desk:hidden">
              Clear all
            </Button>
          )}
          <div className="max-desk:hidden">{props.wideControls}</div>
          <div className="grid w-full grid-cols-2 gap-3 desk:hidden">
            <Button
              variant="secondary"
              icon={SlidersHorizontal}
              onClick={() => panels.setSheet(true)}
            >
              Filters
              {controls.activeCount > 0 && (
                <span className="rounded-tag bg-fill px-1.75 text-[0.8125rem] leading-5 text-on-fill tabular-nums">
                  {controls.activeCount}
                  <span className="sr-only"> active</span>
                </span>
              )}
            </Button>
            {props.phoneControls}
          </div>
          <div className="w-full empty:hidden desk:hidden">
            <FilterChips controls={controls} onClear={props.onClear} />
          </div>
        </div>
        <div
          className={cn(
            'mt-4.5 grid items-start gap-6 desk:mt-5.5',
            hasPanel && 'xl:grid-cols-[30rem_minmax(0,1fr)]',
          )}
        >
          {hasPanel && panel}
          <div className={cn('min-w-0', hasPanel && 'max-xl:hidden')}>{props.children}</div>
        </div>
      </div>
      {!isWide && (
        <FilterSheet
          panels={panels}
          controls={controls}
          onClear={props.onClear}
          showLabel={props.showLabel}
          column={column}
          panel={panel}
        />
      )}
    </div>
  )
}
