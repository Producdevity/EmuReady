import { type GameReportRow } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { cn } from '@/lib/utils'
import { type ListingType } from '@/schemas/common'
import { getReportRowClassName } from './game-report-columns'
import { GameReportListRow, type Hardware } from './GameReportListRow'

interface Props<Report extends GameReportRow> {
  type: ListingType
  hardwareLabel: string
  reports: Report[]
  hardwareOf: (report: Report) => Hardware
  canEdit: boolean
}

export function GameReportsList<Report extends GameReportRow>(props: Props<Report>) {
  return (
    <div className="@container">
      <div
        aria-hidden
        className={cn(
          getReportRowClassName(props.canEdit),
          'hidden pb-2 text-sm text-soft @min-[50rem]:grid',
        )}
      >
        <span>{props.hardwareLabel}</span>
        <span>Emulator</span>
        <span>Rating</span>
        <span>Helpful</span>
        <span>User</span>
        <span>Date</span>
      </div>
      <ul className="inset-lines rounded-list bg-surface">
        {props.reports.map((report) => (
          <GameReportListRow
            key={report.id}
            type={props.type}
            report={report}
            hardware={props.hardwareOf(report)}
            canEdit={props.canEdit}
          />
        ))}
      </ul>
    </div>
  )
}
