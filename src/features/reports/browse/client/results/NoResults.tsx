import { ChevronRight } from 'lucide-react'
import { Button, Card, Skeleton } from '@/components/ui'
import {
  type ActiveGroup,
  getActiveGroups,
} from '@/features/reports/browse/client/filters/active-filters'
import { countText, joinNames } from '@/features/reports/browse/client/filters/filter-text'
import {
  type FilterEvent,
  type ReportFilterControls,
} from '@/features/reports/browse/client/filters/useReportFilters'
import { applyFilterChange } from '@/features/reports/browse/shared/filter-edits'
import { type FilterChange } from '@/features/reports/browse/shared/report-browse.schemas'
import { api } from '@/lib/api'

const CHANGE_EVENTS: Record<FilterChange['change'], FilterEvent['name'] | null> = {
  deviceIds: 'device',
  socIds: 'soc',
  gpuIds: 'gpu',
  cpuIds: 'cpu',
  os: 'os',
  systemIds: 'system',
  emulatorIds: 'emulator',
  sameChip: 'same_chip',
  memory: 'memory',
  minRating: 'performance',
  search: null,
  settings: 'emulator_settings',
  onlyMine: 'my_reports',
}

interface Props {
  controls: ReportFilterControls
  onClear: () => void
}

export function NoResults(props: Props) {
  const { controls } = props
  const { filters, applied } = controls
  const hasFilters = controls.activeCount > 0
  const changesQuery = api.reportBrowse.filterChanges.useQuery(
    { filters: applied },
    { enabled: hasFilters },
  )
  const groups = getActiveGroups(filters, controls.names.selected)
  const changes = changesQuery.data ?? []

  function apply(change: FilterChange['change']) {
    const name = CHANGE_EVENTS[change]
    const labels = change === 'sameChip' ? ['the same chip'] : []
    controls.change(applyFilterChange(filters, change), name ? { name, labels } : undefined)
  }

  return (
    <Card className="max-w-170 p-5 desk:p-8">
      <div aria-live="polite">
        <h2 className="text-section">{getTitle(controls)}</h2>
        {changes.length > 0 && <p className="mt-1.5 text-soft">Each change below has reports.</p>}
      </div>
      {hasFilters && changesQuery.isPending && <Skeleton className="mt-6 h-5 w-3/5" />}
      {changes.length > 0 && (
        <ul className="-mx-5 mt-4.5 inset-lines">
          {changes.map((item) => (
            <li key={item.change}>
              <button
                type="button"
                onClick={() => apply(item.change)}
                className="flex min-h-13.5 w-full cursor-pointer items-center gap-4 px-5 py-2.5 text-left font-semibold hover:bg-accent/5"
              >
                <span className="min-w-0 flex-1 wrap-anywhere">
                  {getChangeLabel(item.change, groups, filters.search)}
                </span>
                <span className="font-normal whitespace-nowrap text-soft tabular-nums">
                  {countText('report', item.reportCount)}
                </span>
                <ChevronRight aria-hidden className="size-4.5 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {hasFilters && (
        <Button variant="secondary" onClick={props.onClear} className="mt-5">
          Clear all filters
        </Button>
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

function getChangeLabel(
  change: FilterChange['change'],
  groups: ActiveGroup[],
  search: string,
): string {
  switch (change) {
    case 'sameChip':
      return 'Include the same chip'
    case 'minRating':
      return 'Show every rating'
    case 'onlyMine':
      return 'Show reports of all users'
    case 'search':
      return `Remove “${search}”`
    case 'settings':
      return 'Remove the emulator settings'
    default: {
      const id = change === 'deviceIds' || change === 'socIds' ? 'hardware' : change
      const group = groups.find((item) => item.id === id)
      return `Remove ${joinNames(group?.values.map((value) => value.label) ?? [])}`
    }
  }
}
