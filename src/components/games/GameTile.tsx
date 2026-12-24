import Link from 'next/link'
import { Cover, RatingRail } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import getGameImageUrl from '@/utils/images/getGameImageUrl'

type Report = RouterOutput['listings']['get']['listings'][number]

interface Props {
  game: Report['game']
  rating: Pick<Report['performance'], 'rank' | 'label'>
}

export function GameTile(props: Props) {
  return (
    <Link href={`/games/${props.game.id}`} className="group block min-w-0">
      <Cover
        title={props.game.title}
        src={getGameImageUrl(props.game)}
        className="transition-transform duration-200 group-hover:-translate-y-0.75"
      />
      <RatingRail rank={props.rating.rank} className="mt-3 mb-2 w-full" />
      <span className="line-clamp-2 leading-5 font-semibold wrap-anywhere group-hover:text-accent">
        {props.game.title}
      </span>
      <span className="mt-0.5 block truncate text-sm text-soft">{props.game.system.name}</span>
      <span className="sr-only">{`Rated ${props.rating.label}`}</span>
    </Link>
  )
}
