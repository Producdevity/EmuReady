import Link from 'next/link'
import { type ReactNode } from 'react'
import { Cover } from '@/components/ui/Cover'
import { ExactDate } from '@/components/ui/ExactDate'
import { REPORT_KINDS } from '@/data/report-kinds'
import { type ListingType } from '@/schemas/common'

interface Props {
  reportType: ListingType
  createdAt: Date
  game: { id: string; title: string; cover: string }
  children: ReactNode
}

export function ReportHeadingLayout(props: Props) {
  const { game } = props

  return (
    <div className="flex items-start gap-3.5 desk:gap-4.5">
      <Cover title={game.title} src={game.cover} size="md" preload />
      <div className="min-w-0">
        <p className="text-soft">
          {REPORT_KINDS[props.reportType].label}, <ExactDate date={props.createdAt} format="date" />
        </p>
        <h1 className="mt-0.5 text-[1.625rem] leading-[1.2] font-semibold text-balance wrap-anywhere">
          <Link href={`/games/${game.id}`} className="relative touch-area hover:text-accent">
            {game.title}
          </Link>
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1.5">{props.children}</div>
      </div>
    </div>
  )
}
