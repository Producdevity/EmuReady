import Link from 'next/link'
import { Cover, List, ListRow, RatingMark, Section } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { type RouterOutput } from '@/types/trpc'
import { brandedName } from '@/utils/hardware-label'
import getGameImageUrl from '@/utils/images/getGameImageUrl'

export const NEWEST_REPORT_COUNT = 5

interface Props {
  reports: RouterOutput['listings']['get']['listings']
  /** What the rows name, next to the system. */
  detail: 'emulator' | 'device'
  allReportsHref: string
}

export function NewestReports(props: Props) {
  if (props.reports.length === 0) return null

  return (
    <Section
      title="Newest reports"
      actions={
        <Link
          href={props.allReportsHref}
          className="relative touch-area font-semibold text-accent hover:underline"
        >
          View all reports
        </Link>
      }
    >
      <List>
        {props.reports.map((report) => (
          <ListRow
            key={report.id}
            href={reportHref('handheld', report.id)}
            leading={
              <Cover title={report.game.title} src={getGameImageUrl(report.game)} size="sm" />
            }
            title={report.game.title}
            detail={[
              report.game.system.name,
              props.detail === 'device' ? brandedName(report.device) : report.emulator.name,
            ].join(', ')}
            trailing={<RatingMark performance={report.performance} />}
          />
        ))}
      </List>
    </Section>
  )
}
