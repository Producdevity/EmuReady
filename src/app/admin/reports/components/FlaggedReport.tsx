import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { GameCover } from '@/app/admin/components/GameCover'
import { RatingMark } from '@/app/admin/components/RatingMark'
import { type AdminReportWithDetails } from '@/app/admin/reports/adminReport'
import { StatusBadge } from '@/components/admin'
import { ApprovalStatus } from '@orm'

interface Props {
  report: AdminReportWithDetails['compatibilityReport']
}

/** The report that the flag is about, with everything a flag usually claims something about. */
export function FlaggedReport(props: Props) {
  const { report } = props

  return (
    <>
      <Link
        href={report.href}
        target="_blank"
        className="mt-4 flex items-center gap-3.5 rounded-control bg-well px-3.5 py-3 shadow-sunken hover:text-accent"
      >
        <GameCover game={report.game} />
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3.5 gap-y-2">
          <span className="min-w-0 flex-[1_1_10rem]">
            <span className="block font-semibold wrap-anywhere">{report.game.title}</span>
            <span className="block text-sm wrap-anywhere text-soft">
              {`${report.reportLabel}, ${report.hardwareLabel}, ${report.emulatorName}, by ${report.author?.name ?? 'a deleted user'}`}
            </span>
          </span>
          {report.status !== ApprovalStatus.APPROVED && <StatusBadge status={report.status} />}
          <RatingMark performance={report.performance} />
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-soft" />
      </Link>
      <p className="mt-2.5 px-0.5 wrap-anywhere whitespace-pre-line text-soft">
        {report.notes ?? 'The report has no note.'}
      </p>
    </>
  )
}
