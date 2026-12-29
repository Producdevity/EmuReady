import {
  getHighestReviewRiskSeverity,
  getReviewRiskGroups,
  type ReviewSource,
} from '@/components/compatibility/review'
import { severityIconConfig } from '@/components/ui'
import { cn } from '@/lib/utils'

interface Props {
  report: Pick<ReviewSource, 'authorRiskProfile' | 'submissionRiskProfile'>
}

export function RiskIcon(props: Props) {
  const severity = getHighestReviewRiskSeverity(getReviewRiskGroups(props.report))
  if (!severity) return null

  const { icon: Icon, className } = severityIconConfig[severity]

  return (
    <span title={`Risk warning: ${severity}`}>
      <Icon aria-hidden className={cn('size-5', className)} />
      <span className="sr-only">{`Risk warning: ${severity}`}</span>
    </span>
  )
}
