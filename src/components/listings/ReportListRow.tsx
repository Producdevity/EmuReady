import Link from 'next/link'
import { type ReactNode } from 'react'
import { Cover, RatingRail } from '@/components/ui'
import { type PerformanceRank } from '@/types/api'
import { getGameCoverUrl } from '@/utils/images/getGameCoverUrl'

interface Props {
  /** Left out for a report without a page, such as a rejected one. */
  href?: string
  game: { title: string } & Parameters<typeof getGameCoverUrl>[0]
  /** The hardware and the emulator. */
  detail: string
  performance?: { label: string; rank: PerformanceRank; description: string | null }
  /** Under the detail, such as the status of the report. */
  note?: ReactNode
  /** Left of the rating on wide screens, such as the date. */
  meta?: ReactNode
  /** Phones show it under the detail instead of leaving it out. */
  hasMetaOnPhones?: boolean
  /** Controls at the end of the row. */
  children?: ReactNode
  /** Controls with text. They get a line of their own on phones. */
  actions?: ReactNode
}

/** One report in a list about a person, where the game comes first. */
export function ReportListRow(props: Props) {
  const { game, performance } = props

  return (
    <li className="relative flex flex-wrap items-center gap-3 px-4 py-3 first:rounded-t-[inherit] last:rounded-b-[inherit] has-[a]:hover:bg-accent/5 sm:flex-nowrap desk:gap-3.5 desk:px-5">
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
        {props.hasMetaOnPhones && <div className="text-sm text-soft sm:hidden">{props.meta}</div>}
        {props.note && <div className="mt-1.5 text-sm">{props.note}</div>}
      </div>
      {props.meta && (
        <div className="shrink-0 text-right text-sm text-soft max-sm:hidden">{props.meta}</div>
      )}
      {performance && (
        <div className="w-18.5 shrink-0 sm:w-22">
          <p title={performance.description ?? undefined} className="font-semibold">
            {performance.label}
          </p>
          <RatingRail rank={performance.rank} className="mt-0.5 w-full" />
        </div>
      )}
      {props.children && <div className="relative shrink-0">{props.children}</div>}
      {props.actions && (
        <div className="relative flex w-full items-center gap-2.5 max-sm:*:data-[slot=button]:flex-1 sm:w-auto sm:shrink-0">
          {props.actions}
        </div>
      )}
    </li>
  )
}
