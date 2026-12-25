import Link from 'next/link'
import { Cover, RatingRail } from '@/components/ui'
import { getRatingColors } from '@/data/ratings'
import { type RouterOutput } from '@/types/trpc'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { formatCountLabel } from '@/utils/text'

type RatedGame = RouterOutput['reportRatings']['wellRatedGames']['games'][number]

interface Props extends RatedGame {
  hasSystem?: boolean
}

export function GameTile(props: Props) {
  const { game } = props

  return (
    <Link href={`/games/${game.id}`} className="group block min-w-0">
      <Cover
        title={game.title}
        src={getGameImageUrl(game)}
        className="transition-transform duration-200 group-hover:-translate-y-0.75"
      />
      <RatingRail rank={props.rating.rank} className="mt-3 mb-2 w-full" />
      <span className="line-clamp-2 leading-5 font-semibold wrap-anywhere group-hover:text-accent">
        {game.title}
      </span>
      {props.hasSystem && (
        <span className="mt-0.5 block truncate text-sm text-soft">{game.system.name}</span>
      )}
      <span className="mt-0.5 block text-sm text-soft tabular-nums">
        <span className={getRatingColors(props.rating.rank).text}>{props.rating.label}</span>
        {`, ${formatCountLabel('report', props.reportCount)}`}
      </span>
    </Link>
  )
}
