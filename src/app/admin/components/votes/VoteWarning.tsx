import { AdminNotice } from '@/components/admin'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  flags: RouterOutput['voteInvestigation']['analyzePatterns']['flags']
}

/** What looks unusual about the votes of a user. */
export function VoteWarning(props: Props) {
  const [first, ...others] = props.flags
  if (!first) return null

  return (
    <AdminNotice tone="warning" title={first.description} className="mb-6">
      {others.length > 0 && (
        <ul>
          {others.map((flag) => (
            <li key={flag.type}>{flag.description}</li>
          ))}
        </ul>
      )}
    </AdminNotice>
  )
}
