import { type UserReport } from '@/app/users/[id]/user-profile'
import { ReportListRow } from '@/components/listings/ReportListRow'
import { ApprovalStatusBadge, LocalizedDate } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { ApprovalStatus } from '@orm'

interface Props {
  report: UserReport
  /** Left out when all reports are for one device. */
  isHardwareShown: boolean
}

export function ReportRow(props: Props) {
  const { report } = props
  const detail = [report.game.system.name, report.emulator.name]
  if (props.isHardwareShown) detail.push(getHardware(report))

  return (
    <ReportListRow
      href={reportHref('device' in report ? 'handheld' : 'pc', report.id)}
      game={report.game}
      detail={detail.join(', ')}
      performance={report.performance}
      note={
        report.status !== ApprovalStatus.APPROVED && (
          <ApprovalStatusBadge status={report.status} showText />
        )
      }
      hasMetaOnPhones
      meta={
        <>
          <p>
            <LocalizedDate date={report.createdAt} format="shortDate" />
          </p>
          {report.voteCount > 0 && <p>{`${report.upvoteCount} of ${report.voteCount} helpful`}</p>}
        </>
      }
    />
  )
}

function getHardware(report: UserReport) {
  if ('device' in report) return brandedName(report.device)
  return `${brandedName(report.cpu)}, ${graphicsLabel(report.gpu)}, ${report.memorySize} GB`
}
