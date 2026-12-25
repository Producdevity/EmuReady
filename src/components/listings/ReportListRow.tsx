import Link from 'next/link'
import { type ReactNode } from 'react'
import { Cover, RatingRail } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type PerformanceRank } from '@/types/api'
import { getGameCoverUrl } from '@/utils/images/getGameCoverUrl'

interface Props {
  /** Left out for a report without a page, such as a rejected one. */
  href?: string
  game: { title: string } & Parameters<typeof getGameCoverUrl>[0]
  /** The hardware and the emulator. */
  detail: string
  performance: { label: string; rank: PerformanceRank; description: string | null }
  /** Under the detail, such as the status of the report. */
  note?: ReactNode
  /** Left of the rating on wide screens, such as the date. */
  meta?: ReactNode
  /** Takes the place of the rating on phones. */
  status?: ReactNode
  /** Controls at the end of the row. */
  children?: ReactNode
}

/** One report in a list about a person, where the game comes first. */
export function ReportListRow(props: Props) {
  const { game, performance } = props

  return (
    <li className="relative flex items-center gap-3 px-4 py-3 first:rounded-t-[inherit] last:rounded-b-[inherit] has-[a]:hover:bg-accent/5 desk:gap-3.5 desk:px-5">
      <Cover title={game.title} src={getGameCoverUrl(game)} size="sm" />
      <div className="min-w-0 flex-1">
        {props.href ? (
          <Link
            href={props.href}
            className="font-semibold wrap-anywhere after:absolute after:inset-0"
          >
            {game.title}
          </Link>
        ) : (
          <span className="font-semibold wrap-anywhere">{game.title}</span>
        )}
        <p className="text-sm wrap-anywhere text-soft">{props.detail}</p>
        {props.note && <div className="mt-1.5 text-sm">{props.note}</div>}
      </div>
      {props.meta && (
        <div className="shrink-0 text-right text-sm text-soft max-sm:hidden">{props.meta}</div>
      )}
      {props.status}
      <div className={cn('w-18.5 shrink-0 sm:w-22', props.status && 'max-sm:hidden')}>
        <p title={performance.description ?? undefined} className="font-semibold">
          {performance.label}
        </p>
        <RatingRail rank={performance.rank} className="mt-0.5 w-full" />
      </div>
      {props.children && <div className="relative shrink-0">{props.children}</div>}
    </li>
  )
}
