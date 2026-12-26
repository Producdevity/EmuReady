import { ChevronRight } from 'lucide-react'
import {
  type ActiveGroup,
  getActiveGroups,
} from '@/features/reports/browse/client/filters/active-filters'
import {
  type FilterEvent,
  type ReportFilterControls,
} from '@/features/reports/browse/client/filters/useReportFilters'
import { applyFilterChange } from '@/features/reports/browse/shared/filter-edits'
import { type FilterChange } from '@/features/reports/browse/shared/report-browse.schemas'
import { formatCountLabel, joinNames } from '@/utils/text'
import { focusResultTitle } from './result-title'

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
  ratings: 'performance',
  search: null,
  settings: 'emulator_settings',
  onlyMine: 'my_reports',
}

interface Props {
  controls: ReportFilterControls
  changes: FilterChange[]
}

/** Changes of the filters that find more reports, with how many they find. */
export function FilterChangeList(props: Props) {
  const { controls, changes } = props
  const { filters } = controls
  const groups = getActiveGroups(filters, controls.names.selected)

  function apply(change: FilterChange['change']) {
    const name = CHANGE_EVENTS[change]
    const labels = change === 'sameChip' ? ['the same chip'] : []
    controls.change(applyFilterChange(filters, change), name ? { name, labels } : undefined)
    focusResultTitle()
  }

  return (
    <ul className="inset-lines">
      {changes.map((item) => (
        <li key={item.change}>
          <button
            type="button"
            onClick={() => apply(item.change)}
            className="flex min-h-13.5 w-full cursor-pointer items-center gap-4 px-4 py-2.5 text-left desk:px-5 font-semibold hover:bg-accent/5"
          >
            <span className="min-w-0 flex-1 wrap-anywhere">
              {getChangeLabel(item.change, groups, filters.search)}
            </span>
            <span className="font-normal whitespace-nowrap text-soft tabular-nums">
              {formatCountLabel('report', item.reportCount)}
            </span>
            <ChevronRight aria-hidden className="size-4.5 shrink-0" />
          </button>
        </li>
      ))}
    </ul>
  )
}

function getChangeLabel(
  change: FilterChange['change'],
  groups: ActiveGroup[],
  search: string,
): string {
  switch (change) {
    case 'sameChip':
      return 'Include the same chip'
    case 'ratings':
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
