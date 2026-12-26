import { X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { buttonSurfaceClassName, pressMotionClassName } from '@/components/ui/key-surface'
import {
  type ActiveGroup,
  getActiveGroups,
} from '@/features/reports/browse/client/filters/active-filters'
import { useRatingLabels } from '@/features/reports/browse/client/filters/useRatingLabels'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { focusResultTitle } from '@/features/reports/browse/client/results/result-title'
import { cn } from '@/lib/utils'
import { shownRatingsText } from '@/utils/shown-ratings'

interface Props {
  controls: ReportFilterControls
  onClear: () => void
}

/** The pressed chip goes away, and the focus must not go with it. */
function focusNextChip(pressed: HTMLElement) {
  const chips = [...(pressed.closest('ul')?.querySelectorAll<HTMLElement>('[data-chip]') ?? [])]
  const index = chips.indexOf(pressed)
  const next = chips[index + 1] ?? chips[index - 1]
  if (next) next.focus()
  else focusResultTitle()
}

export function FilterChips(props: Props) {
  const { controls } = props
  const { filters } = controls
  const ratingLabels = useRatingLabels()
  const groups = [...getActiveGroups(filters, controls.names.selected), ...getOtherGroups()]
  /** Removing the last chip leaves its space, so the results below stay in place. */
  const [hasSpace, setHasSpace] = useState(false)
  if (groups.length > 0 && !hasSpace) setHasSpace(true)
  if (groups.length === 0) return hasSpace ? <div className="h-14" /> : null

  function getOtherGroups(): ActiveGroup[] {
    const others: ActiveGroup[] = []
    if (filters.ratings.length > 0 && ratingLabels.size > 0) {
      others.push({
        id: 'ratings',
        values: [
          {
            id: 'ratings',
            label: shownRatingsText(filters.ratings, (rank) => ratingLabels.get(rank) ?? ''),
            filtersWithout: { ...filters, ratings: [] },
            eventWithout: { name: 'performance', labels: [] },
          },
        ],
      })
    }
    if (filters.search !== '') {
      others.push({
        id: 'search',
        values: [
          {
            id: 'search',
            label: `“${filters.search}”`,
            filtersWithout: { ...filters, search: '' },
          },
        ],
      })
    }
    if (filters.onlyMine) {
      others.push({
        id: 'onlyMine',
        values: [
          {
            id: 'onlyMine',
            label: 'Only my reports',
            filtersWithout: { ...filters, onlyMine: false },
            eventWithout: { name: 'my_reports', labels: [] },
          },
        ],
      })
    }
    return others
  }

  return (
    <ul
      aria-label="Active filters"
      className="-mx-(--page-side) -mt-1 -mb-3.5 flex scrollbar-hide items-center gap-2.5 overflow-x-auto px-(--page-side) pt-2.5 pb-5"
    >
      {groups.map((group) => (
        <li
          key={group.id}
          className={cn(
            'flex shrink-0 items-center',
            group.values.length > 1 && 'rounded-xl bg-well p-1 shadow-sunken',
          )}
        >
          {group.values.map((value, valueIndex) => {
            const label = group.name ? `${group.name}: ${value.label}` : value.label
            return (
              <span key={value.id} className="contents">
                {valueIndex > 0 && <span className="px-1.75 text-sm text-soft">or</span>}
                <button
                  type="button"
                  aria-label={`Remove ${label}`}
                  data-chip
                  onClick={(event) => {
                    focusNextChip(event.currentTarget)
                    controls.change(value.filtersWithout, value.eventWithout)
                  }}
                  className={cn(
                    buttonSurfaceClassName,
                    pressMotionClassName,
                    'inline-flex cursor-pointer items-center gap-2 rounded-button-sm pr-2.5 pl-3.5 text-[0.9375rem] font-medium whitespace-nowrap',
                    group.values.length > 1 ? 'h-9' : 'h-11',
                  )}
                >
                  {label}
                  <X aria-hidden className="size-4 shrink-0 text-soft" />
                </button>
              </span>
            )
          })}
        </li>
      ))}
      {controls.activeCount > 1 && (
        <li className="shrink-0">
          <Button
            variant="link"
            size="sm"
            onClick={() => {
              props.onClear()
              focusResultTitle()
            }}
            className="h-11 px-2"
          >
            Clear all
          </Button>
        </li>
      )}
    </ul>
  )
}
