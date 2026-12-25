import { StatusBadge } from '@/components/admin'
import { Cover, ListRow, LocalizedDate } from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { FLAG_REASON_NAMES } from '@/features/reports/flag/shared/flag-reasons'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  flag: RouterOutput['listingReports']['getUserReports']['reports'][number]
}

/** A flag on a report of the person the page is about. */
export function FlagRow(props: Props) {
  const { flag } = props

  return (
    <ListRow
      href={reportHref(flag.listingType, flag.listingId)}
      title={flag.gameTitle}
      leading={<Cover title={flag.gameTitle} src={null} size="sm" />}
      detail={
        <>
          <span className="block">
            {`${REPORT_KINDS[flag.listingType].label}, ${FLAG_REASON_NAMES[flag.reason]}, flagged by ${flag.reportedBy.name ?? 'a user without a name'}, `}
            <LocalizedDate date={flag.createdAt} format="date" />
          </span>
          {flag.description && <span className="block">{flag.description}</span>}
          {flag.reviewedBy && (
            <span className="block">
              {[`Reviewed by ${flag.reviewedBy.name ?? 'a user without a name'}`, flag.reviewNotes]
                .filter(Boolean)
                .join(': ')}
            </span>
          )}
        </>
      }
      trailing={<StatusBadge status={flag.status} />}
    />
  )
}
