import Link from 'next/link'
import { type ReactNode } from 'react'
import { BannedUserBadge, Cover, RatingRail, VerifiedDeveloperBadge } from '@/components/ui'
import { PC_OS_LABELS } from '@/data/pc-os'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { OwnVote } from './OwnVote'
import { type ReportColumnKey } from './report-columns'
import { getEmulatorVersion, getHardware, type ReportRow } from './report-row'
import { ReportDate } from './ReportDate'
import { TwoLines } from './TwoLines'

interface Props {
  report: ReportRow
  column: ReportColumnKey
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
          <TwoLines
            name={
              <Link
                href={props.href}
                data-report-link
                className="outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-accent"
              >
                {report.game.title}
              </Link>
            }
            isStrong
            detail={getGameDetail()}
          />
        </span>
      )
    case 'device':
    case 'gpu':
      return (
        <TwoLines
          name={hardware.name}
          detail={shown.has('soc') || shown.has('cpu') ? null : hardware.detail}
        />
      )
    case 'soc':
    case 'cpu':
      return <TwoLines name={hardware.detail ?? 'Unknown'} />
    case 'memory':
      return 'memorySize' in report ? <span>{`${report.memorySize} GB`}</span> : null
    case 'os':
      return 'os' in report ? (
        <TwoLines name={PC_OS_LABELS[report.os]} detail={report.osVersion} />
      ) : null
    case 'system':
      return <TwoLines name={report.game.system.name} />
    case 'emulator':
      return <TwoLines name={report.emulator.name} detail={getEmulatorVersion(report)} />
    case 'rating':
      return (
        <span className="block">
          <span className="mb-1 block font-medium">{report.performance.label}</span>
          <RatingRail rank={report.performance.rank} />
        </span>
      )
    case 'helpful':
      return report.totalVotes === 0 ? (
        <span className="whitespace-nowrap text-soft">No votes</span>
      ) : (
        <span className="flex items-center gap-1.5 whitespace-nowrap tabular-nums">
          {`${report.upVotes} of ${report.totalVotes}`}
          <OwnVote vote={report.userVote} />
        </span>
      )
    case 'user':
      return report.author ? (
        <span className="flex min-w-0 items-center gap-1.5">
          <Link
            href={`/users/${report.author.id}`}
            className="relative z-1 truncate hover:text-accent hover:underline"
          >
            {report.author.name ?? 'Anonymous'}
          </Link>
          {report.isVerifiedDeveloper && <VerifiedDeveloperBadge size="sm" />}
          <BannedUserBadge
            isBanned={report.author.isBanned}
            label="BANNED"
            tooltip="This user has been banned"
          />
        </span>
      ) : (
        <span className="text-soft">Anonymous</span>
      )
    case 'date':
      return (
        <span className="text-soft">
          <ReportDate date={report.createdAt} />
        </span>
      )
    case 'save':
      return <span className="relative z-1">{props.saveButton}</span>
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
