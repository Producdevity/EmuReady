import Link from 'next/link'
import { Badge, Cover, RatingRail } from '@/components/ui'
import { countText } from '@/features/reports/browse/client/filters/filter-text'
import { type BrowseGame } from '@/features/reports/browse/shared/report-browse.schemas'
import getGameImageUrl from '@/utils/images/getGameImageUrl'

interface Props {
  game: BrowseGame
  ratingLabels: ReadonlyMap<number, string>
  preload?: boolean
}

export function GameCard(props: Props) {
  const { game } = props
  const rating = game.rank === null ? undefined : props.ratingLabels.get(game.rank)

  return (
    <Link href={`/games/${game.id}`} className="group block min-w-0">
      <Cover
        title={game.title}
        src={getGameImageUrl(game)}
        preload={props.preload}
        className="transition-transform duration-200 group-hover:-translate-y-0.75"
      />
      {game.rank === null ? (
        <span className="mt-3 mb-2 block h-3" />
      ) : (
        <RatingRail rank={game.rank} className="mt-3 mb-2 w-full" />
      )}
      <span className="line-clamp-2 leading-5 font-semibold wrap-anywhere group-hover:text-accent">
        {game.title}
      </span>
      <span className="mt-0.5 block text-sm leading-5 text-soft">
        {game.reportCount === 0
          ? 'No reports'
          : [rating, countText('report', game.reportCount)].filter(Boolean).join(', ')}
      </span>
      {game.isPending && (
        <Badge variant="warning" size="sm" className="mt-1.5">
          Under review
        </Badge>
      )}
    </Link>
  )
}
