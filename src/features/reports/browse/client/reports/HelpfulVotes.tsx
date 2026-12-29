import { OwnVote } from './OwnVote'
import { type ReportRow } from './report-row'

interface Props {
  report: ReportRow
}

export function HelpfulVotes(props: Props) {
  const { upVotes, totalVotes, userVote } = props.report
  if (totalVotes === 0) return <span className="whitespace-nowrap text-soft">No votes</span>
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums">
      {`${upVotes} of ${totalVotes}`}
      <OwnVote vote={userVote} />
    </span>
  )
}
