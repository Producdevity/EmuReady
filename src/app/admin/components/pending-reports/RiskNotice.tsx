import { AdminNotice } from '@/components/admin'
import { getReviewRiskGroups, type ReviewSource } from '@/components/compatibility/review'

interface Props {
  report: Pick<ReviewSource, 'authorRiskProfile' | 'submissionRiskProfile'>
}

export function RiskNotice(props: Props) {
  const signals = getReviewRiskGroups(props.report).flatMap((group) => group.signals)
  if (signals.length === 0) return null

  return (
    <AdminNotice tone="warning" title="Check before you approve" className="mt-4">
      <ul className="mt-1 list-disc space-y-0.5 pl-4.5">
        {signals.map((signal) => (
          <li key={signal.label}>
            <span className="font-semibold">{signal.label}</span>
            {`. ${signal.description}`}
          </li>
        ))}
      </ul>
    </AdminNotice>
  )
}
