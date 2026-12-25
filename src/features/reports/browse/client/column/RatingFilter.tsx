import { RatingMatrix, Skeleton, Slider } from '@/components/ui'
import { getRatingColors, RATING_COUNT } from '@/data/ratings'
import { countText } from '@/features/reports/browse/client/filters/filter-text'
import { type FilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { useRatingLabels } from '@/features/reports/browse/client/filters/useRatingLabels'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { filterAnalytics } from '@/lib/analytics/filterAnalytics'

const RANKS = Array.from({ length: RATING_COUNT }, (_, index) => RATING_COUNT - index)
const MATRIX_ROWS = 7

interface Props {
  controls: ReportFilterControls
  summary: FilterSummary
}

export function RatingFilter(props: Props) {
  const { controls, summary } = props
  const { filters } = controls
  const labels = useRatingLabels()

  function finish() {
    controls.finishChange()
    if (filters.minRating === controls.written.minRating) return
    const label = filters.minRating < RATING_COUNT ? labels.get(filters.minRating) : undefined
    filterAnalytics.select(controls.type, 'performance', label ? [label] : [])
  }

  return (
    <section
      aria-label="Ratings"
      className="rounded-card bg-well px-4.5 pt-4 pb-3.5 shadow-sunken-deep"
    >
      <h2 className="mb-3 flex justify-between gap-3 leading-6 font-semibold">
        Minimum rating
        <span aria-hidden>{getValueLabel(filters.minRating, labels.get(filters.minRating))}</span>
      </h2>
      <RatingMatrix
        rows={MATRIX_ROWS}
        minimumRank={filters.minRating}
        ratings={RANKS.map((rank) => ({
          rank,
          label: labels.get(rank) ?? '',
          count: summary.ratings?.[rank - 1] ?? 0,
        }))}
        summary={<span aria-live="polite">{getSummary(summary, filters.minRating)}</span>}
      >
        <Slider
          label="Minimum rating"
          isHeadingHidden
          lit="after"
          hasStopLabels
          stops={RANKS.map((rank) => ({
            label: labels.get(rank) ?? '',
            valueLabel: getValueLabel(rank, labels.get(rank)),
            className: getRatingColors(rank).fill,
          }))}
          value={RATING_COUNT - filters.minRating}
          onChange={(position) =>
            controls.changeGradually({ ...filters, minRating: RATING_COUNT - position })
          }
          onPointerUp={finish}
          onBlur={finish}
          className="mt-2.5"
        />
      </RatingMatrix>
    </section>
  )
}

function getSummary(summary: FilterSummary, minRating: number) {
  if (summary.isError) return 'The numbers could not be loaded'
  if (summary.total === undefined || summary.matching === undefined) {
    return <Skeleton className="my-1 h-3 w-28" />
  }
  if (minRating === RATING_COUNT) return countText('report', summary.total)
  return (
    <>
      <span className="font-semibold text-ink">{summary.matching.toLocaleString('en')}</span>
      {` of ${countText('report', summary.total)}`}
    </>
  )
}

function getValueLabel(rank: number, label = '') {
  if (rank === RATING_COUNT) return 'Any'
  return rank === 1 || label === '' ? label : `${label} or better`
}
