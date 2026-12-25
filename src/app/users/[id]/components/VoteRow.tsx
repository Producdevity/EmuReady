import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { type UserProfile } from '@/app/users/[id]/user-profile'
import { ReportListRow } from '@/components/listings/ReportListRow'
import { LocalizedDate } from '@/components/ui'
import { votedReportHardware, votedReportHref } from '@/features/users/shared/profile-votes'

interface Props {
  vote: UserProfile['votes']['items'][number]
}

export function VoteRow(props: Props) {
  const { report, value, createdAt } = props.vote
  const Icon = value ? ThumbsUp : ThumbsDown

  return (
    <ReportListRow
      href={votedReportHref(report)}
      game={report.game}
      detail={`${votedReportHardware(report)}, ${report.emulator.name}`}
      performance={report.performance}
      note={
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Icon aria-hidden className={value ? 'size-4 text-success' : 'size-4 text-danger'} />
          {value ? 'Voted helpful' : 'Voted not helpful'}
        </span>
      }
      meta={<LocalizedDate date={createdAt} format="shortDate" />}
    />
  )
}
