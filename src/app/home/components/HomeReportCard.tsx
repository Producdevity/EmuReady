import { ThumbsUp } from 'lucide-react'
import Link from 'next/link'
import { ReportDate } from '@/components/listings/ReportDate'
import { Cover, RatingMark } from '@/components/ui'
import { keySurfaceClassName, pressMotionClassName } from '@/components/ui/key-surface'
import { reportHref } from '@/data/report-kinds'
import { CommentCount } from '@/features/reports/browse/client/reports/CommentCount'
import { ReportLink } from '@/features/reports/browse/client/reports/ReportLink'
import { cn } from '@/lib/utils'
import { type RouterOutput } from '@/types/trpc'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import getGameImageUrl from '@/utils/images/getGameImageUrl'

type FeaturedReport = RouterOutput['reports']['featured'][number]

interface Props {
  report: FeaturedReport
  isHardwareShown: boolean
}

export function HomeReportCard(props: Props) {
  const { report } = props
  const { author, game, voteCount } = report
  const helpfulCount = Math.round(report.successRate * voteCount)

  return (
    <article
      className={cn(
        keySurfaceClassName,
        pressMotionClassName,
        'relative flex h-full gap-4 rounded-list p-3.5 large-text:flex-col',
      )}
    >
      <Cover title={game.title} src={getGameImageUrl(game)} size="md" className="self-start" />
      <div className="flex min-w-0 flex-1 flex-col text-sm leading-5 text-soft">
        <h3 className="line-clamp-2 text-base leading-5.5 font-semibold text-ink wrap-anywhere">
          <ReportLink
            href={reportHref(report.reportType, report.id)}
            className="after:rounded-list"
          >
            {game.title}
          </ReportLink>
        </h3>
        {props.isHardwareShown && (
          <p className="wrap-anywhere">
            {report.reportType === 'pc'
              ? `${brandedName(report.cpu)} / ${graphicsLabel(report.gpu)}`
              : brandedName(report.device)}
          </p>
        )}
        <p className="wrap-anywhere">{`${game.system.name}, ${report.emulator.name}`}</p>
        <div className="mt-auto flex items-end gap-3 pt-2 large-text:flex-wrap">
          <RatingMark performance={report.performance} className="text-base leading-5 text-ink" />
          <div className="min-w-0 flex-1 text-right large-text:text-left">
            {author ? (
              <Link
                href={`/users/${author.id}`}
                className="relative z-1 ml-auto block w-fit max-w-full truncate hover:text-accent hover:underline large-text:ml-0"
              >
                {author.name ?? 'Anonymous'}
              </Link>
            ) : (
              <span className="block">Anonymous</span>
            )}
            <div className="flex flex-wrap items-center justify-end gap-x-2.5 tabular-nums large-text:justify-start">
              {voteCount > 0 && (
                <span className="flex items-center gap-1">
                  <ThumbsUp aria-hidden className="size-3.5" />
                  <span aria-hidden>{`${helpfulCount}/${voteCount}`}</span>
                  <span className="sr-only">{`${helpfulCount} of ${voteCount} found it helpful`}</span>
                </span>
              )}
              <CommentCount count={report._count.comments} />
              <ReportDate date={report.createdAt} />
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
