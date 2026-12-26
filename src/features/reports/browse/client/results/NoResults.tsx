import { type ReactNode } from 'react'
import { Button, Card, Skeleton } from '@/components/ui'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { api } from '@/lib/api'
import { FilterChangeList } from './FilterChangeList'
import { focusResultTitle } from './result-title'

interface Props {
  controls: ReportFilterControls
  onClear: () => void
  /** A way to add what is missing. */
  addLink?: ReactNode
}

export function NoResults(props: Props) {
  const { controls } = props
  const hasFilters = controls.activeCount > 0
  const changesQuery = api.reportBrowse.filterChanges.useQuery(
    { filters: controls.applied },
    { enabled: hasFilters },
  )
  const changes = changesQuery.data ?? []

  return (
    <Card className="px-0 py-5 desk:py-8">
      <div aria-live="polite" className="px-5 desk:px-8">
        <h2 className="text-section">{getTitle(controls)}</h2>
        {changes.length > 0 && <p className="mt-1.5 text-soft">These changes show reports:</p>}
      </div>
      {hasFilters && changesQuery.isPending && (
        <Skeleton className="mx-5 mt-6 h-5 w-3/5 desk:mx-8" />
      )}
      {changes.length > 0 && (
        <div className="mt-4.5 desk:px-3">
          <FilterChangeList controls={controls} changes={changes} />
        </div>
      )}
      {(hasFilters || props.addLink) && (
        <div className="mx-5 mt-5 flex flex-wrap gap-3 desk:mx-8">
          {hasFilters && (
            <Button
              variant="secondary"
              onClick={() => {
                props.onClear()
                focusResultTitle()
              }}
            >
              Clear all filters
            </Button>
          )}
          {props.addLink}
        </div>
      )}
    </Card>
  )
}

function getTitle(controls: ReportFilterControls): string {
  const { applied, activeCount } = controls
  if (applied.search !== '') {
    const where = applied.searchTitles ? 'title' : 'title or note'
    return `No ${where} contains “${applied.search}”.`
  }
  return activeCount > 0 ? 'No reports match these filters' : 'No reports yet'
}
