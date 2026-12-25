import { SegmentedTabs } from '@/components/ui'
import { type FilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'

interface Props {
  controls: ReportFilterControls
  summary: FilterSummary
}

export function ReportTypeTabs(props: Props) {
  const { controls, summary } = props
  const { type } = controls

  return (
    <SegmentedTabs
      tabs={[
        {
          id: 'handheld',
          label: 'Handheld',
          count: type === 'handheld' ? summary.matching : summary.otherMatching,
        },
        {
          id: 'pc',
          label: 'PC',
          count: type === 'pc' ? summary.matching : summary.otherMatching,
        },
      ]}
      activeTab={type}
      onTabChange={(next) => {
        if (next !== type) controls.switchType()
      }}
      className="grid w-full auto-cols-fr"
    />
  )
}
