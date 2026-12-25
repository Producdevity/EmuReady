import { type ReactNode } from 'react'
import { EmulatorName } from '@/components/listings/EmulatorName'
import { ReportDate } from '@/components/listings/ReportDate'
import { RowAuthor } from '@/components/listings/RowAuthor'
import { RowTooltip } from '@/components/listings/RowTooltip'
import { Cover, EditButton, LocalizedDate, RatingRail } from '@/components/ui'
import { PC_OS_LABELS } from '@/data/pc-os'
import { adminEditReportHref } from '@/data/report-kinds'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { breakAfterSlash } from '@/utils/text'
import { CommentCount } from './CommentCount'
import { HelpfulVotes } from './HelpfulVotes'
import { RatingName } from './RatingName'
import { type ReportColumnKey } from './report-columns'
import { getEmulatorVersion, getHardware, type ReportRow } from './report-row'
import { ReportLink } from './ReportLink'
import { TwoLines } from './TwoLines'
import { VerifiedMark } from './VerifiedMark'

interface Props {
  report: ReportRow
  column: ReportColumnKey
  /** Names the row and links to the report. */
  isFirst: boolean
  /** Columns that are on screen or need not be, so no fact stands in a row twice. */
  shown: ReadonlySet<ReportColumnKey>
  href: string
  saveButton: ReactNode
}

export function ReportCell(props: Props) {
  const { report, shown } = props
  const hardware = getHardware(report)

  switch (props.column) {
    case 'game':
      return (
        <span className="flex min-w-0 items-center gap-3.5">
          <Cover
            title={report.game.title}
            src={getGameImageUrl(report.game)}
            size="sm"
            className="w-8.5"
          />
          <TwoLines name={renderName(report.game.title)} isStrong detail={getGameDetail()} />
        </span>
      )
    case 'device':
    case 'gpu':
      return (
        <TwoLines
          name={renderName(hardware.name)}
          isStrong={props.isFirst}
          detail={getHardwareDetail()}
        />
      )
    case 'soc':
    case 'cpu':
      return <TwoLines name={renderName(hardware.detail ?? 'Unknown')} isStrong={props.isFirst} />
    case 'memory':
      return 'memorySize' in report ? <span>{`${report.memorySize} GB`}</span> : null
    case 'os':
      return 'os' in report ? (
        <TwoLines name={PC_OS_LABELS[report.os]} detail={report.osVersion} />
      ) : null
    case 'system':
      return <TwoLines name={report.game.system.name} />
    case 'emulator':
      return (
        <span className="@container/emulator block">
          <EmulatorName emulator={report.emulator}>
            <TwoLines
              name={renderName(breakAfterSlash(report.emulator.name))}
              isStrong={props.isFirst}
              detail={getEmulatorVersion(report)}
            />
          </EmulatorName>
        </span>
      )
    case 'rating':
      return (
        <span className="block">
          <span className="mb-1 flex items-center gap-1.5 font-semibold">
            <RatingName report={report} href={props.href} />
            <VerifiedMark report={report} href={props.href} />
          </span>
          <RatingRail rank={report.performance.rank} />
        </span>
      )
    case 'helpful':
      return <HelpfulVotes report={report} />
    case 'user':
      return <RowAuthor author={report.author} isVerifiedDeveloper={report.isVerifiedDeveloper} />
    case 'date':
      return (
        <RowTooltip
          href={props.href}
          text={<LocalizedDate date={report.createdAt} format="dateTime" />}
        >
          <span className="text-soft">
            <ReportDate date={report.createdAt} />
            <CommentCount count={report._count.comments} />
          </span>
        </RowTooltip>
      )
    case 'save':
      return <span className="relative z-1">{props.saveButton}</span>
    case 'edit':
      return (
        <span className="relative z-1">
          <EditButton
            href={adminEditReportHref('device' in report ? 'handheld' : 'pc', report.id)}
            title="Edit report"
          />
        </span>
      )
  }

  function renderName(name: string) {
    return props.isFirst ? <ReportLink href={props.href}>{name}</ReportLink> : name
  }

  function getHardwareDetail() {
    if (props.isFirst && !shown.has('emulator')) return report.emulator.name
    return shown.has('soc') || shown.has('cpu') ? null : hardware.detail
  }

  /** The device and the emulator matter most, so they stand here when their column is not shown. */
  function getGameDetail() {
    const missing = [
      !shown.has('device') && !shown.has('gpu') && hardware.name,
      !shown.has('emulator') && report.emulator.name,
    ].filter(Boolean)
    if (missing.length > 0) return missing.join(', ')
    return shown.has('system') ? null : report.game.system.name
  }
}
