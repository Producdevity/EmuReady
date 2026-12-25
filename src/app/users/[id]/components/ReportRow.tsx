import { type UserReport } from '@/app/users/[id]/user-profile'
import { ReportListRow } from '@/components/listings/ReportListRow'
import { ApprovalStatusBadge, LocalizedDate, SuccessRateBar } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { formatCountLabel } from '@/utils/text'
import { ApprovalStatus } from '@orm'

interface Props {
  report: UserReport
}

export function ReportRow(props: Props) {
  const { report } = props

  return (
    <ReportListRow
      href={reportHref('device' in report ? 'handheld' : 'pc', report.id)}
      game={report.game}
      detail={`${getHardware(report)}, ${report.emulator.name}`}
      performance={report.performance}
      note={
        report.status !== ApprovalStatus.APPROVED && (
          <ApprovalStatusBadge status={report.status} showText />
        )
      }
      meta={
        <>
          <LocalizedDate date={report.createdAt} format="monthDay" />
          {report.voteCount > 0 && (
            <div className="mt-1 flex items-center gap-2">
              <SuccessRateBar
                rate={report.successRate * 100}
                voteCount={report.voteCount}
                compact
              />
              {formatCountLabel('vote', report.voteCount)}
            </div>
          )}
        </>
      }
    />
  )
}

function getHardware(report: UserReport) {
  if ('device' in report) return brandedName(report.device)
  return `${brandedName(report.cpu)}, ${graphicsLabel(report.gpu)}, ${report.memorySize} GB`
}
