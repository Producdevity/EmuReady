import Link from 'next/link'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { AdminNotice } from '@/components/admin'
import { getReviewRiskGroups, type ReviewSource } from '@/components/compatibility/review'
import { RISK_SIGNAL_TYPES } from '@/schemas/authorRisk'

interface Props {
  report: Pick<ReviewSource, 'authorRiskProfile' | 'submissionRiskProfile'>
}

export function RiskNotice(props: Props) {
  const signals = getReviewRiskGroups(props.report).flatMap((group) => group.signals)
  const { authorRiskProfile } = props.report
  const isBanned = authorRiskProfile?.signals.some(
    (signal) => signal.type === RISK_SIGNAL_TYPES.ACTIVE_BAN,
  )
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
      {isBanned && (
        <p className="mt-1.5">
          Approving rejects this report instead, because its author is banned.
        </p>
      )}
      {authorRiskProfile && (
        <Link
          href={`${ADMIN_ROUTES.USERS}/${authorRiskProfile.authorId}`}
          target="_blank"
          className="mt-2 inline-block font-semibold text-accent hover:underline"
        >
          View the other reports of this user
        </Link>
      )}
    </AdminNotice>
  )
}
