import { Badge, severityBadgeVariant, severityIconConfig } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type AuthorRiskProfile } from '@/schemas/authorRisk'
import { type SubmissionRiskProfile } from '@/schemas/submissionRisk'
import { getHighestReviewRiskSeverity, getReviewRiskGroups } from './reviewRiskDisplay'

interface Props {
  authorRiskProfile: AuthorRiskProfile | null | undefined
  submissionRiskProfile: SubmissionRiskProfile | null | undefined
  className?: string
}

export function ReviewRiskWarningBanner(props: Props) {
  const groups = getReviewRiskGroups(props)
  const severity = getHighestReviewRiskSeverity(groups)
  if (!severity) return null

  const { icon: Icon, className: iconClassName } = severityIconConfig[severity]

  return (
    <div className={cn('space-y-3 rounded-xl bg-well p-4 text-sm shadow-sunken', props.className)}>
      <h4 className="flex items-center gap-2 text-base font-semibold">
        <Icon aria-hidden className={cn('size-5 shrink-0', iconClassName)} />
        Review Risk Warning
      </h4>
      {groups.map((group) => (
        <div key={group.title}>
          <p className="font-medium text-soft">{group.title}</p>
          <ul className="mt-1 space-y-1.5">
            {group.signals.map((signal) => (
              <li key={signal.label} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Badge variant={severityBadgeVariant[signal.severity]} size="sm">
                  {signal.severity}
                </Badge>
                <span className="font-medium">{signal.label}</span>
                <span className="text-soft">{signal.description}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="text-soft">Review this report carefully before making a decision.</p>
    </div>
  )
}
