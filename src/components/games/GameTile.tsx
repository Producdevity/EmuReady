import Link from 'next/link'
import { type ReactNode } from 'react'
import { Cover, RatingRail } from '@/components/ui'
import { getRatingColors } from '@/data/ratings'
import { type PerformanceRank } from '@/types/api'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { formatCountLabel } from '@/utils/text'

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
      className="group block min-w-0"
    >
      <Cover
        title={game.title}
        src={getGameImageUrl(game)}
        preload={props.preload}
        className="transition-transform duration-200 group-hover:-translate-y-0.75"
      />
      {rating ? (
        <RatingRail rank={rating.rank} className="mt-3 mb-2 w-full" />
      ) : (
        <span className="mt-3 mb-2 block h-3" />
      )}
      <span className="line-clamp-2 leading-5 font-semibold wrap-anywhere group-hover:text-accent">
        {game.title}
      </span>
      {props.systemName && (
        <span className="mt-0.5 block truncate text-sm leading-5 text-soft">
          {props.systemName}
        </span>
      )}
      <span className="mt-0.5 block text-sm leading-5 text-soft tabular-nums">
        {rating?.label && (
          <>
            <span className={getRatingColors(rating.rank).text}>{rating.label}</span>
            {', '}
          </>
        )}
        <span className="whitespace-nowrap">
          {props.reportCount === 0 ? 'No reports' : formatCountLabel('report', props.reportCount)}
        </span>
      </span>
      {props.children}
    </Link>
  )
}
