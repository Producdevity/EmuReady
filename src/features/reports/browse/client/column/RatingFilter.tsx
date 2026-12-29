import { RatingRange, Skeleton } from '@/components/ui'
import { RATING_COUNT } from '@/data/ratings'
import { type FilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { useRatingLabels } from '@/features/reports/browse/client/filters/useRatingLabels'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { filterAnalytics } from '@/lib/analytics/filterAnalytics'
import { formatCountLabel } from '@/utils/text'

const RANKS = Array.from({ length: RATING_COUNT }, (_, index) => index + 1)

interface Props {
  controls: ReportFilterControls
  summary: FilterSummary
}

export function RatingFilter(props: Props) {
  const { controls, summary } = props
  const { filters } = controls
  const labels = useRatingLabels()

  return (
    <RatingRange
      ratings={RANKS.map((rank) => ({
        rank,
        label: labels.get(rank) ?? '',
        count: summary.ratings?.[rank - 1] ?? 0,
      }))}
      shown={filters.ratings}
      rows={7}
      summary={
        <span aria-live="polite" className="flow-root">
          {getSummary(summary, filters.ratings.length > 0)}
        </span>
      }
      onChange={(ratings) => controls.changeGradually({ ...filters, ratings })}
      onFinish={(ratings) => {
        controls.finishChange()
        filterAnalytics.select(
          controls.type,
          'performance',
          ratings.map((rank) => labels.get(rank) ?? ''),
        )
      }}
    />
  )
}

function getSummary(summary: FilterSummary, isFiltered: boolean) {
  if (summary.isError) return 'The numbers could not be loaded'
  if (summary.total === undefined || summary.matching === undefined) {
    return <Skeleton className="my-1 h-3 w-28" />
  }
  if (!isFiltered) return formatCountLabel('report', summary.total)
  return (
    <>
      <span className="font-semibold text-ink">{summary.matching.toLocaleString('en')}</span>
      {` of ${formatCountLabel('report', summary.total)}`}
    </>
  )
}
