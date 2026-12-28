import { PerformanceBadge } from '@/components/ui'
import { type CompatibilityReportReviewPerformance } from './reviewItem'

interface Props {
  performance: CompatibilityReportReviewPerformance | null
}

export function PerformanceSection(props: Props) {
  if (!props.performance) return null

  return (
    <div>
      <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Performance</h3>
      <PerformanceBadge
        className="justify-start"
        rank={props.performance.rank}
        label={props.performance.label}
        description={props.performance.description}
      />
    </div>
  )
}
