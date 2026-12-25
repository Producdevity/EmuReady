'use client'

import { MessageSquare } from 'lucide-react'
import Link from 'next/link'
import { EmulatorLogo } from '@/components/icons'
import { ReportAuthor } from '@/components/listings/ReportAuthor'
import { RowTooltip } from '@/components/listings/RowTooltip'
import { EditButton, LocalizedDate, RatingRail, VerifiedDeveloperBadge } from '@/components/ui'
import { adminEditReportHref, reportHref } from '@/data/report-kinds'
import { type GameReportRow } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { cn } from '@/lib/utils'
import { type ListingType } from '@/schemas/common'
import { getReportRowClassName } from './game-report-columns'

export interface Hardware {
  name: string
  details: string | null
}

interface Props {
  type: ListingType
  report: GameReportRow
  hardware: Hardware
  canEdit: boolean
}

export function GameReportListRow(props: Props) {
  const { type, report, hardware } = props
  const href = reportHref(type, report.id)

  return (
    <li
      className={cn(
        getReportRowClassName(props.canEdit),
        'relative items-center gap-y-1.5 py-3 hover:bg-accent/5',
      )}
    >
      <div className="min-w-0">
        <Link href={href} className="font-semibold wrap-anywhere after:absolute after:inset-0">
          {hardware.name}
        </Link>
        {hardware.details && <p className="text-sm text-soft">{hardware.details}</p>}
      </div>

      <div className="relative flex min-w-0 items-center gap-2 justify-self-start @max-[46rem]:row-start-2">
        <EmulatorLogo name={report.emulator.name} logo={report.emulator.logo} size="sm" />
        <span className="min-w-0 wrap-anywhere">{report.emulator.name}</span>
        {report.isVerifiedDeveloper && <VerifiedDeveloperBadge size="sm" />}
      </div>

      <div className="col-start-2 row-start-1 @min-[46rem]:col-start-3">
        <p className="font-semibold">
          {report.performance.description ? (
            <RowTooltip href={href} text={report.performance.description}>
              {report.performance.label}
            </RowTooltip>
          ) : (
            report.performance.label
          )}
        </p>
        <RatingRail rank={report.performance.rank} className="mt-0.5" />
      </div>

      <p className="text-sm text-soft">
        {report.voteCount > 0 ? (
          <>
            <span className="font-medium text-ink">{`${report.upVotes} of ${report.voteCount}`}</span>{' '}
            <span className="@min-[46rem]:sr-only">found this helpful</span>
          </>
        ) : (
          'No votes'
        )}
      </p>

      <div className="relative min-w-0 justify-self-start text-sm wrap-anywhere">
        <ReportAuthor author={report.author} />
      </div>

      <div className="text-sm text-soft">
        <RowTooltip href={href} text={<LocalizedDate date={report.createdAt} format="dateTime" />}>
          <LocalizedDate date={report.createdAt} format="date" />
        </RowTooltip>
        {report.commentCount > 0 && (
          <span className="flex items-center gap-1">
            <MessageSquare aria-hidden className="size-3.5" />
            {report.commentCount}
            <span className="sr-only">{report.commentCount === 1 ? ' comment' : ' comments'}</span>
          </span>
        )}
      </div>

      {props.canEdit && (
        <div className="relative justify-self-end @max-[46rem]:col-start-2">
          <EditButton href={adminEditReportHref(type, report.id)} title="Edit report" />
        </div>
      )}
    </li>
  )
}
