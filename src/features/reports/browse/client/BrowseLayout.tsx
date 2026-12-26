import { SlidersHorizontal } from 'lucide-react'
import { type ReactNode, useRef } from 'react'
import * as z from 'zod'
import { Button } from '@/components/ui'
import { WIDE_QUERY } from '@/data/breakpoints'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'
import { FilterColumn, type FilterColumnProps } from './column/FilterColumn'
import { ReportTypeTabs } from './column/ReportTypeTabs'
import { ResultSearch } from './column/ResultSearch'
import { FilterPanel } from './panels/FilterPanel'
import { PanelOverColumn } from './panels/PanelOverColumn'
import { focusResultTitle, RESULT_TITLE_ID, RESULTS_ID } from './results/result-title'
import { FilterChips } from './sheet/FilterChips'
import { FilterSheet } from './sheet/FilterSheet'

interface Props extends Omit<FilterColumnProps, 'children' | 'search' | 'onHide'> {
  title: ReactNode
  /** Stands above the filters and the results, with the title of the page. */
  header?: ReactNode
  /** Inside a page that has its own width and title. */
  isEmbedded?: boolean
  /** Names the search field, such as "Search in these games". */
  searchLabel: string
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

/** Filters in a column beside the results that can be hidden, or in a sheet on a phone. */
export function BrowseLayout(props: Props) {
  const { controls, summary, panels } = props
  const isWide = useMediaQuery(WIDE_QUERY)
  const [isHidden, setIsHidden] = useLocalStorage(
    storageKeys.reportFilters.isColumnHidden,
    false,
    z.boolean(),
  )
  const showButtonRef = useRef<HTMLButtonElement>(null)
  const Title = props.header || props.isEmbedded ? 'h2' : 'h1'
  const hasPanel = isWide && panels.panel !== null

  const search = <ResultSearch controls={controls} label={props.searchLabel} />

  function hideColumn() {
    setIsHidden(true)
    requestAnimationFrame(() => showButtonRef.current?.focus())
  }

  function renderColumn(columnSearch?: ReactNode) {
    return (
      <FilterColumn
        controls={controls}
        summary={summary}
        panels={panels}
        search={columnSearch}
        hidesSystem={props.hidesSystem}
        onHide={columnSearch ? undefined : hideColumn}
      >
        {props.filterSwitches}
      </FilterColumn>
    )
  }

  const panel = panels.panel && (
    <FilterPanel
      panel={panels.panel}
      controls={controls}
      summary={summary}
      onClose={panels.closePanel}
    />
  )

  return (
    <div
      data-wide-results={isHidden || undefined}
      className={cn(
        'flex flex-col',
        !props.isEmbedded &&
          'page-width pt-5 max-desk:min-h-[calc(100dvh-var(--header-height))] desk:pt-5.5 desk:pb-16',
        !isHidden &&
          'desk:grid desk:grid-cols-[20rem_minmax(0,1fr)] desk:items-start desk:gap-x-6.5 xl:grid-cols-[20.75rem_minmax(0,1fr)] xl:gap-x-9',
      )}
    >
      {props.header && <div className="desk:col-span-full">{props.header}</div>}
      <div
        className={cn(
          'sticky top-(--header-height) -mx-4.5 max-desk:hidden',
          isHidden && 'hidden',
          hasPanel && 'h-[calc(100dvh-var(--header-height))]',
        )}
      >
        <aside
          aria-label="Filters"
          className={cn(
            'max-h-[calc(100dvh-var(--header-height))] scrollbar-hide overflow-y-auto mask-b-from-[calc(100%-1.5rem)] px-4.5 pt-1.5 pb-6 transition-opacity duration-140',
            hasPanel && 'invisible opacity-0',
          )}
        >
          {renderColumn()}
        </aside>
        {hasPanel && <PanelOverColumn openedAt={panels.openedAt}>{panel}</PanelOverColumn>}
      </div>
      <div
        id={RESULTS_ID}
        className="flex min-w-0 flex-1 scroll-mt-[calc(var(--header-height)+1.5rem)] flex-col desk:pt-1.5"
      >
        {(!isWide || isHidden) && (
          <div className={cn('mb-4.5', isHidden ? 'desk:max-w-80' : 'desk:hidden')}>
            <ReportTypeTabs controls={controls} summary={summary} />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 desk:min-h-12.5">
          {isHidden && (
            <Button
              ref={showButtonRef}
              variant="secondary"
              icon={SlidersHorizontal}
              onClick={() => setIsHidden(false)}
              className="max-desk:hidden"
            >
              Show filters
            </Button>
          )}
          <Title
            id={RESULT_TITLE_ID}
            tabIndex={-1}
            aria-live="polite"
            className="text-title outline-none max-xl:basis-full desk:mr-auto max-[83rem]:xl:text-[1.75rem]"
          >
            {props.title}
          </Title>
          {!isHidden && (
            <Button
              variant="link"
              onClick={() => {
                props.onClear()
                focusResultTitle()
              }}
              className={cn('px-2 max-desk:hidden', controls.activeCount < 2 && 'invisible')}
            >
              Clear all
            </Button>
          )}
          <div className="max-w-62.5 min-w-35 flex-1 max-xl:max-w-none max-desk:hidden">
            {search}
          </div>
          <div className="max-desk:hidden">{props.wideControls}</div>
          <div className={cn('w-full empty:hidden', !isHidden && 'desk:hidden')}>
            <FilterChips controls={controls} onClear={props.onClear} />
          </div>
        </div>
        <div className="mt-4.5 min-w-0 desk:mt-5.5">{props.children}</div>
      </div>
      <div className="pointer-events-none sticky bottom-0 z-20 -mx-(--page-side) grid grid-cols-2 gap-3 bg-linear-to-t from-ground from-60% px-(--page-side) pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] *:pointer-events-auto *:h-12.5 *:bg-ground desk:hidden">
        <Button variant="secondary" icon={SlidersHorizontal} onClick={() => panels.setSheet(true)}>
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
      {!isWide && (
        <FilterSheet
          panels={panels}
          controls={controls}
          onClear={props.onClear}
          showLabel={props.showLabel}
          column={renderColumn(search)}
          panel={panel}
        />
      )}
    </div>
  )
}
