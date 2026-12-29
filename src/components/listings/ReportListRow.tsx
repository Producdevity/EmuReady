import Link from 'next/link'
import { type ReactNode } from 'react'
import { Cover, RatingMark } from '@/components/ui'
import { type PerformanceRank } from '@/types/api'
import { getGameCoverUrl } from '@/utils/images/getGameCoverUrl'

interface Props {
  href?: string
  game: { title: string } & Parameters<typeof getGameCoverUrl>[0]
  detail: string
  performance?: { label: string; rank: PerformanceRank; description: string | null }
  note?: ReactNode
  meta?: ReactNode
  hasMetaOnPhones?: boolean
  children?: ReactNode
  actions?: ReactNode
}

export function ReportListRow(props: Props) {
  const { game, performance } = props

  return (
    <li className="relative flex flex-wrap items-center gap-3 px-4 py-3 first:rounded-t-[inherit] last:rounded-b-[inherit] has-[a]:hover:bg-accent/5 sm:flex-nowrap desk:gap-3.5 desk:px-5">
      <Cover title={game.title} src={getGameCoverUrl(game)} size="sm" />
      <div className="min-w-0 flex-1 large-text:min-w-1/2">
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
      {performance && <RatingMark performance={performance} />}
      {props.children && <div className="relative shrink-0">{props.children}</div>}
      {props.actions && (
        <div className="relative flex w-full items-center gap-2.5 max-sm:*:data-[slot=button]:flex-1 sm:w-auto sm:shrink-0">
          {props.actions}
        </div>
      )}
    </li>
  )
}
