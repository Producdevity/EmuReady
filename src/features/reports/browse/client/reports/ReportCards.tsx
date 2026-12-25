import Link from 'next/link'
import { Cover, List, RatingRail } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { useArrowFocus } from '@/hooks/useArrowFocus'
import { useReturnToOpened } from '@/hooks/useReturnToOpened'
import { type ListingType } from '@/schemas/common'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { getHardware, type ReportRow } from './report-row'
import { ReportDate } from './ReportDate'

interface Props {
  type: ListingType
  reports: ReportRow[]
}

/** The reports on a phone. */
export function ReportCards(props: Props) {
  const listRef = useReturnToOpened<HTMLUListElement>(true)
  useArrowFocus(listRef, '[data-item] > a')

  return (
    <List ref={listRef} surface="flat">
      {props.reports.map((report) => (
        <li
          key={report.id}
          data-item={report.id}
          className="first:rounded-t-[inherit] last:rounded-b-[inherit]"
        >
          <Link
            href={reportHref(props.type, report.id)}
            className="flex min-h-16 items-center gap-3 rounded-[inherit] px-3.5 py-3"
          >
            <Cover title={report.game.title} src={getGameImageUrl(report.game)} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block leading-5 font-semibold wrap-anywhere">
                {report.game.title}
              </span>
              <span className="block text-sm leading-5 text-soft">{getHardware(report).name}</span>
              <span className="block text-sm leading-5 text-soft">
                {`${report.emulator.name}, `}
                <ReportDate date={report.createdAt} />
              </span>
            </span>
            <span className="w-19 shrink-0">
              <span className="mb-1 block font-medium">{report.performance.label}</span>
              <RatingRail rank={report.performance.rank} className="w-full" />
            </span>
          </Link>
        </li>
      ))}
    </List>
  )
}
