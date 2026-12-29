import { X } from 'lucide-react'
import { type ReactNode } from 'react'
import {
  Button,
  Dialog,
  DialogClose,
  dialogCloseClassName,
  DialogSurface,
  DialogTitle,
} from '@/components/ui'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { type FilterPanels } from '@/features/reports/browse/client/panels/useFilterPanels'
import { cn } from '@/lib/utils'

const columnClassName = 'mx-auto w-full max-w-150'

interface Props {
  panels: FilterPanels
  controls: ReportFilterControls
  onClear: () => void
  /** Closes the sheet, such as "Show 216 games". */
  showLabel: string
  column: ReactNode
  panel: ReactNode
}

/** All filters on a phone or tablet. An open panel takes the place of the column. */
export function FilterSheet(props: Props) {
  const { panels, controls } = props
  const hasPanel = panels.panel !== null

  return (
    <Dialog open={panels.isSheetOpen} onOpenChange={panels.setSheet}>
      <DialogSurface
        aria-describedby={undefined}
        onEscapeKeyDown={(event) => {
          if (!hasPanel) return
          event.preventDefault()
          panels.closePanel()
        }}
        overlayClassName="bg-ground"
        areaClassName="p-0"
        className="flex size-full flex-col pb-[env(safe-area-inset-bottom)]"
      >
        <header
          className={cn(
            columnClassName,
            'flex shrink-0 items-center gap-2 px-4 pt-3 pb-4',
            hasPanel && 'sr-only',
          )}
        >
          <DialogTitle className="mr-auto text-title">Filters</DialogTitle>
          {controls.activeCount > 0 && (
            <Button variant="link" onClick={props.onClear} className="px-3">
              Clear all
            </Button>
          )}
          <DialogClose aria-label="Close" className={dialogCloseClassName}>
            <X aria-hidden />
          </DialogClose>
        </header>
        <div
          className={cn(
            'min-h-0 flex-1 overflow-y-auto overscroll-contain pt-1 pb-6',
            hasPanel && 'hidden',
          )}
        >
          <div className={cn(columnClassName, 'px-4')}>{props.column}</div>
        </div>
        {hasPanel && (
          <div className={cn(columnClassName, 'min-h-0 flex-1 p-4 pb-2')}>{props.panel}</div>
        )}
        <footer className={cn(columnClassName, 'shrink-0 px-4 pt-3.5 pb-4.5')}>
          {hasPanel ? (
            <Button size="lg" isFullWidth onClick={panels.closePanel}>
              Done
            </Button>
          ) : (
            <Button size="lg" isFullWidth onClick={() => panels.setSheet(false)}>
              {props.showLabel}
            </Button>
          )}
        </footer>
      </DialogSurface>
    </Dialog>
  )
}
