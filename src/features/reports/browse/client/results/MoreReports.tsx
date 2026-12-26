import { Card } from '@/components/ui'
import { type FilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { api } from '@/lib/api'
import { FilterChangeList } from './FilterChangeList'

const FEW_RESULTS = 3

interface Props {
  controls: ReportFilterControls
  summary: FilterSummary
  /** How many games or reports the list has. */
  total: number
}

/** Below a list that is almost empty. */
export function MoreReports(props: Props) {
  const { controls, summary, total } = props
  const hasFew = total > 0 && total <= FEW_RESULTS && controls.activeCount > 0
  const changesQuery = api.reportBrowse.filterChanges.useQuery(
    { filters: controls.applied },
    { enabled: hasFew },
  )
  const changes = changesQuery.data?.filter(
    ({ reportCount }) => reportCount > (summary.matching ?? 0),
  )
  if (!hasFew || !changes || changes.length === 0) return null

  return (
    <Card className="mt-8 max-w-170 px-0 pt-5 pb-2 desk:px-1">
      <h2 className="px-4 pb-2 text-lg desk:px-5 font-semibold">More reports with a change</h2>
      <FilterChangeList controls={controls} changes={changes} />
    </Card>
  )
}
