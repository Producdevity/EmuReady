import Link from 'next/link'
import { type ReactNode } from 'react'
import { ReportDate } from '@/components/listings/ReportDate'
import { RowAuthor } from '@/components/listings/RowAuthor'
import { Cover, EditButton, List, RatingRail } from '@/components/ui'
import { adminEditReportHref, reportHref } from '@/data/report-kinds'
import { useArrowFocus } from '@/hooks/useArrowFocus'
import { useReturnToOpened } from '@/hooks/useReturnToOpened'
import { type ListingType } from '@/schemas/common'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { HelpfulVotes } from './HelpfulVotes'
import { type ReportListViewer } from './report-columns'
import { getHardware, type ReportRow } from './report-row'
import { VerifiedMark } from './VerifiedMark'

interface Props {
  type: ListingType
  reports: ReportRow[]
  viewer: ReportListViewer
  renderSaveButton: (report: ReportRow) => ReactNode
}

/** The reports on a phone. */
export function ReportCards(props: Props) {
  const { type, viewer } = props
  const listRef = useReturnToOpened<HTMLUListElement>(true)
  useArrowFocus(listRef, '[data-report-link]')

  return (
    <List ref={listRef} surface="flat">
      {props.reports.map((report) => {
        const href = reportHref(type, report.id)
        return (
          <li
            key={report.id}
            data-item={report.id}
            className="relative flex gap-3 px-3.5 py-3 first:rounded-t-[inherit] last:rounded-b-[inherit]"
          >
            <Cover
              title={report.game.title}
              src={getGameImageUrl(report.game)}
              size="sm"
              className="self-start"
            />
            <div className="min-w-0 flex-1 text-sm leading-5 text-soft">
              <div className="flex gap-3">
                <div className="min-w-0 flex-1">
                  <Link
                    href={href}
                    data-report-link
                    className="block text-base leading-5 font-semibold text-ink wrap-anywhere outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-accent"
                  >
                    {report.game.title}
                  </Link>
                  <p>{getHardware(report).name}</p>
                  <p>{`${report.game.system.name}, ${report.emulator.name}`}</p>
                </div>
                <div className="w-19 shrink-0 text-base text-ink">
                  <p className="mb-1 flex items-center gap-1 leading-5 font-semibold">
                    {report.performance.label}
                    <VerifiedMark report={report} href={href} />
                  </p>
                  <RatingRail rank={report.performance.rank} className="w-full" />
                </div>
              </div>
              <div className="mt-0.5 flex min-h-5 items-center gap-3">
                <RowAuthor
                  author={report.author}
                  isVerifiedDeveloper={report.isVerifiedDeveloper}
                />
                <HelpfulVotes report={report} />
                <ReportDate date={report.createdAt} />
                {viewer !== 'signedOut' && (
                  <div className="relative z-1 -my-1.5 ml-auto flex gap-1.5">
                    {viewer === 'editor' && (
                      <EditButton href={adminEditReportHref(type, report.id)} title="Edit report" />
                    )}
                    {props.renderSaveButton(report)}
                  </div>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </List>
  )
}
