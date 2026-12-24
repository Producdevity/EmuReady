import { X } from 'lucide-react'
import { Button } from '@/components/ui'
import { RATING_COUNT } from '@/data/ratings'
import {
  type ActiveGroup,
  getActiveGroups,
} from '@/features/reports/browse/client/filters/active-filters'
import { useRatingLabels } from '@/features/reports/browse/client/filters/useRatingLabels'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'

interface Props {
  controls: ReportFilterControls
  onClear: () => void
}

export function FilterChips(props: Props) {
  const { controls } = props
  const { filters } = controls
  const ratingLabels = useRatingLabels()
  const groups = [...getActiveGroups(filters, controls.names.selected), ...getOtherGroups()]
  if (groups.length === 0) return null

  function getOtherGroups(): ActiveGroup[] {
    const ratingLabel = ratingLabels.get(filters.minRating)
    const others: ActiveGroup[] = []
    if (filters.minRating < RATING_COUNT && ratingLabel) {
      others.push({
        id: 'minRating',
        values: [
          {
            id: 'minRating',
            label: filters.minRating === 1 ? ratingLabel : `${ratingLabel} or better`,
            filtersWithout: { ...filters, minRating: RATING_COUNT },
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
    <ul aria-label="Active filters" className="flex flex-wrap items-center gap-2.5">
      {groups.map((group, groupIndex) => (
        <li key={group.id} className="contents">
          {groupIndex > 0 && <span className="text-sm text-soft">and</span>}
          {group.values.map((value, valueIndex) => {
            const label = group.name ? `${group.name}: ${value.label}` : value.label
            return (
              <span key={value.id} className="contents">
                {valueIndex > 0 && <span className="text-sm text-soft">or</span>}
                <button
                  type="button"
                  aria-label={`Remove ${label}`}
                  onClick={() => controls.change(value.filtersWithout, value.eventWithout)}
                  className="inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-lg bg-card-face pr-2.5 pl-3.5 text-left text-[0.9375rem] leading-5 font-medium shadow-low"
                >
                  <span className="min-w-0 wrap-anywhere">{label}</span>
                  <X aria-hidden className="size-4 shrink-0 text-soft" />
                </button>
              </span>
            )
          })}
        </li>
      ))}
      {controls.activeCount > 1 && (
        <li>
          <Button variant="link" size="sm" onClick={props.onClear} className="h-11 px-2">
            Clear all
          </Button>
        </li>
      )}
    </ul>
  )
}
