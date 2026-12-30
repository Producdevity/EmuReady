import Link from 'next/link'
import { Cover, List, ListRow, RatingMark, Section } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { type RouterOutput } from '@/types/trpc'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { newest } from '@/utils/newest'

export const NEWEST_REPORT_COUNT = 5

interface Props {
  reports: RouterOutput['listings']['get']['listings']
  detail: 'emulator' | 'device'
  allReportsHref: string
  pcReports?: RouterOutput['pcListings']['get']['pcListings']
  pcReportsHref?: string
}

export function NewestReports(props: Props) {
  const reports = newest(props.reports, props.pcReports ?? [], NEWEST_REPORT_COUNT)
  if (reports.length === 0) return null

  return (
    <Section
      title="Newest reports"
      actions={
        <div className="flex flex-wrap gap-x-4 gap-y-2.5">
          {props.reports.length > 0 && (
            <Link
              href={props.allReportsHref}
              className="relative touch-area font-semibold text-accent hover:underline"
            >
              {props.pcReports?.length ? 'View Handheld Reports' : 'View all reports'}
            </Link>
          )}
          {props.pcReports?.length && props.pcReportsHref ? (
            <Link
              className="relative touch-area font-semibold text-accent hover:underline"
              href={props.pcReportsHref}
            >
              View PC Reports
            </Link>
          ) : null}
        </div>
      }
    >
      <List>
        {reports.map((report) => (
          <ListRow
            key={report.game.id + report.id}
            href={reportHref('device' in report ? 'handheld' : 'pc', report.id)}
            leading={
              <Cover title={report.game.title} src={getGameImageUrl(report.game)} size="sm" />
            }
            title={report.game.title}
            detail={[
              report.game.system.name,
              props.detail === 'emulator'
                ? report.emulator.name
                : 'device' in report
                  ? brandedName(report.device)
                  : `${brandedName(report.cpu)} / ${graphicsLabel(report.gpu)}`,
            ].join(', ')}
            trailing={<RatingMark performance={report.performance} />}
          />
        ))}
      </List>
    </Section>
  )
}
