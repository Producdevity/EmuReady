import { ReportListRow } from '@/components/listings/ReportListRow'
import { LocalizedDate } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { type BookmarkStatus } from '@/features/bookmarks/client/hooks/useBulkBookmarkStatuses'
import { type RouterOutput } from '@/types/trpc'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import BookmarkButton from './BookmarkButton'

type HandheldBookmark = Extract<
  RouterOutput['bookmarks']['getListingBookmarks'],
  { visibility: 'visible' }
>['items'][number]
type PcBookmark = Extract<
  RouterOutput['bookmarks']['getPcListingBookmarks'],
  { visibility: 'visible' }
>['items'][number]

type Props = { status: BookmarkStatus } & (
  { variant: 'handheld'; item: HandheldBookmark } | { variant: 'pc'; item: PcBookmark }
)

export function BookmarkRow(props: Props) {
  const report = props.variant === 'pc' ? props.item.pcListing : props.item.listing
  const hardware =
    props.variant === 'pc'
      ? [graphicsLabel(props.item.pcListing.gpu), brandedName(props.item.pcListing.cpu)]
      : [brandedName(props.item.listing.device)]

  return (
    <ReportListRow
      href={reportHref(props.variant, report.id)}
      game={report.game}
      detail={[...hardware, report.emulator.name].join(', ')}
      performance={report.performance}
      hasMetaOnPhones
      meta={
        <>
          <p>
            Saved <LocalizedDate date={props.item.createdAt} format="shortDate" />
          </p>
          <p>
            {report.voteCount === 0
              ? 'No votes'
              : `${report.upvoteCount} of ${report.voteCount} helpful`}
          </p>
        </>
      }
    >
      <BookmarkButton reportType={props.variant} reportId={report.id} status={props.status} />
    </ReportListRow>
  )
}
