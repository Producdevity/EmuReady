import Link from 'next/link'
import { ApprovalStatusBadge, Cover, LocalizedDate } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { type ReportPart } from './report'

interface Props extends ReportPart {
  isStatusShown: boolean
}

export function ReportHeading(props: Props) {
  const { game, createdAt, status } = props.report
  const kind = REPORT_KINDS[props.reportType]

  return (
    <div className="mb-5 flex items-center gap-4.5">
      <Cover title={game.title} src={getGameImageUrl(game)} size="md" preload />
      <div className="min-w-0">
        <p className="text-soft">
          {kind.label}, <LocalizedDate date={createdAt} format="date" />
        </p>
        <h1 className="text-[1.625rem] leading-[1.2] font-semibold text-balance wrap-anywhere">
          <Link href={`/games/${game.id}`} className="hover:text-accent">
            {game.title}
          </Link>
        </h1>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link
            href={`${kind.path}?systemIds=${game.system.id}`}
            className="text-soft hover:text-accent"
          >
            {game.system.name}
          </Link>
          {props.isStatusShown && <ApprovalStatusBadge status={status} showText />}
        </p>
      </div>
    </div>
  )
}
