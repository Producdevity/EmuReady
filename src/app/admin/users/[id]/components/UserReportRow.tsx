import { StatusBadge } from '@/components/admin'
import { Cover, ListRow, PerformanceBadge } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { type ListingType } from '@/schemas/common'
import { type ApprovalStatus } from '@orm'

interface Props {
  type: ListingType
  report: {
    id: string
    game: { title: string }
    emulator: { name: string }
    performance: { rank: number; label: string; description: string | null }
  }
  hardware: string
  status?: ApprovalStatus
}

export function UserReportRow(props: Props) {
  const { report } = props

  return (
    <ListRow
      href={reportHref(props.type, report.id)}
      title={report.game.title}
      detail={`${props.hardware}, ${report.emulator.name}`}
      leading={<Cover title={report.game.title} src={null} size="sm" />}
      trailing={
        <span className="flex shrink-0 flex-wrap items-center justify-end gap-x-4 gap-y-1.5 max-desk:flex-col max-desk:items-end">
          {props.status && <StatusBadge status={props.status} />}
          <PerformanceBadge
            rank={report.performance.rank}
            label={report.performance.label}
            description={report.performance.description}
          />
        </span>
      }
    />
  )
}
