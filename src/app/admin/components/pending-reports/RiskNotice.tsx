import Link from 'next/link'
import { SeverityBadge } from '@/app/admin/components/SeverityBadge'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { AdminNotice } from '@/components/admin'
import { getReviewRiskGroups, type ReviewSource } from '@/components/compatibility/review'
import { isAuthorBanned } from './is-author-banned'

interface Props {
  report: Pick<ReviewSource, 'authorRiskProfile' | 'submissionRiskProfile'>
}

export function RiskNotice(props: Props) {
  const signals = getReviewRiskGroups(props.report).flatMap((group) => group.signals)
  const { authorRiskProfile } = props.report
  if (signals.length === 0) return null

  return (
    <AdminNotice tone="warning" title="Check before you approve" className="mt-4">
      <ul className="mt-1 space-y-1">
        {signals.map((signal) => (
          <li key={signal.label}>
            <SeverityBadge severity={signal.severity} />
            <span className="ml-2 font-semibold">{signal.label}</span>
            {`. ${signal.description}`}
          </li>
        ))}
      </ul>
      {isAuthorBanned(props.report) && (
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
