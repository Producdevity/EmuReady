import Link from 'next/link'
import { type ReactNode } from 'react'
import { Cover, RatingRail } from '@/components/ui'
import { getRatingColors } from '@/data/ratings'
import { cn } from '@/lib/utils'
import { type PerformanceRank } from '@/types/api'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { formatCountLabel } from '@/utils/text'
import {
  tileRailClassName,
  tileRatingClassName,
  tileTextClassName,
  tileTextWithSystemClassName,
} from './game-tile'

interface Props {
  game: Parameters<typeof getGameImageUrl>[0] & { id: string; title: string }
  rating: { rank: PerformanceRank; label: string | undefined } | null
  reportCount: number
  /** Opens the game with this device filtered. */
  deviceId?: string
  systemName?: string
  preload?: boolean
  children?: ReactNode
}

export function GameTile(props: Props) {
  const { game, rating } = props

  return (
    <Link
      href={`/games/${game.id}${props.deviceId ? `?deviceIds=${props.deviceId}` : ''}`}
      className="group @container block min-w-0"
    >
      <Cover
        title={game.title}
        src={getGameImageUrl(game)}
        preload={props.preload}
        className="transition-transform duration-200 group-hover:-translate-y-0.75"
      />
      <RatingRail rank={rating?.rank ?? null} className={tileRailClassName} />
      <span className={cn(tileRatingClassName, 'text-soft tabular-nums')}>
        {rating?.label && (
          <>
            <span
              className={cn(
                'font-semibold @max-[9.75rem]:block',
                getRatingColors(rating.rank).text,
              )}
            >
              {rating.label}
            </span>
            <span className="@max-[9.75rem]:hidden">, </span>
          </>
        )}
        {props.reportCount === 0 ? 'No reports' : formatCountLabel('report', props.reportCount)}
      </span>
      <span
        className={cn('block', props.systemName ? tileTextWithSystemClassName : tileTextClassName)}
      >
        <span className="line-clamp-2 leading-5 font-semibold wrap-anywhere group-hover:text-accent">
          {game.title}
        </span>
        {props.systemName && (
          <span className="mt-0.5 line-clamp-2 text-sm leading-5 text-soft">
            {props.systemName}
          </span>
        )}
        {props.children}
      </span>
    </Link>
  )
}
