import { type ReactNode } from 'react'
import { ReportDate } from '@/components/listings/ReportDate'
import { RowAuthor } from '@/components/listings/RowAuthor'
import { Cover, EditButton, List, RatingRail } from '@/components/ui'
import { adminEditReportHref, reportHref } from '@/data/report-kinds'
import { useArrowFocus } from '@/hooks/useArrowFocus'
import { useReturnToOpened } from '@/hooks/useReturnToOpened'
import { type ListingType } from '@/schemas/common'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { CommentCount } from './CommentCount'
import { HelpfulVotes } from './HelpfulVotes'
import { type ReportColumnKey, type ReportListViewer } from './report-columns'
import { getCardFacts, type ReportRow } from './report-row'
import { ReportLink } from './ReportLink'
import { VerifiedMark } from './VerifiedMark'

interface Props {
  type: ListingType
  reports: ReportRow[]
  /** Facts that are left out because the page or the filters give them one answer. */
  sameColumns: ReportColumnKey[]
  viewer: ReportListViewer
  renderSaveButton: (report: ReportRow) => ReactNode
}

/** The reports on a phone. */
export function ReportCards(props: Props) {
  const { type, viewer } = props
  const listRef = useReturnToOpened<HTMLUListElement>(true)
  useArrowFocus(listRef, '[data-report-link]')

  return (
    <List ref={listRef} surface="flat" className="[--line-inset:0.875rem]">
      {props.reports.map((report) => {
        const href = reportHref(type, report.id)
        const { title, details, hasCover } = getCardFacts(report, props.sameColumns)
        return (
          <li
            key={report.id}
            data-item={report.id}
            className="relative flex gap-3 px-3.5 py-3 first:rounded-t-[inherit] last:rounded-b-[inherit]"
          >
            {hasCover && (
              <Cover
                title={report.game.title}
                src={getGameImageUrl(report.game)}
                size="sm"
                className="self-start"
              />
            )}
            <div className="min-w-0 flex-1 text-sm leading-5 text-soft">
              <div className="flex gap-3 large-text:flex-wrap">
                <div className="min-w-0 flex-1 large-text:basis-full">
                  <ReportLink
                    href={href}
                    className="block text-base leading-5 font-semibold text-ink wrap-anywhere"
                  >
                    {title}
                  </ReportLink>
                  {details.map((detail) => (
                    <p key={detail}>{detail}</p>
                  ))}
                </div>
                <div className="w-[5rem] shrink-0 text-base text-ink">
                  <p className="mb-1 flex items-center gap-1 leading-5 font-semibold">
                    {report.performance.label}
                    <VerifiedMark report={report} href={href} />
                  </p>
                  <RatingRail rank={report.performance.rank} className="w-full" />
                </div>
              </div>
              <div className="mt-0.5 flex min-h-5 items-center gap-3">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
                  <RowAuthor
                    author={report.author}
                    isVerifiedDeveloper={report.isVerifiedDeveloper}
                  />
                  <HelpfulVotes report={report} />
                  <ReportDate date={report.createdAt} />
                  <CommentCount count={report._count.comments} />
                </div>
                {/* Visitors keep the place of the save button free, so signing in moves nothing. */}
                <div className="relative z-1 -my-3 -mr-3 flex min-w-10 shrink-0 items-center">
                  {viewer === 'editor' && (
                    <EditButton href={adminEditReportHref(type, report.id)} title="Edit report" />
                  )}
                  {viewer !== 'signedOut' && props.renderSaveButton(report)}
                </div>
              </div>
            </div>
          </li>
        )
      })}
    </List>
  )
}
