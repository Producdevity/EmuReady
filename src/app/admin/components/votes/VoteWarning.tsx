import { SeverityBadge } from '@/app/admin/components/SeverityBadge'
import { AdminNotice } from '@/components/admin'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  flags: RouterOutput['voteInvestigation']['analyzePatterns']['flags']
}

/** What looks unusual about the votes of a user. */
export function VoteWarning(props: Props) {
  if (props.flags.length === 0) return null

  return (
    <AdminNotice tone="warning" title="These votes look unusual" className="mb-6">
      <ul className="mt-1 space-y-1">
        {props.flags.map((flag) => (
          <li key={flag.type} className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <SeverityBadge severity={flag.severity} />
            <span>{flag.description}</span>
          </li>
        ))}
      </ul>
    </AdminNotice>
  )
}
