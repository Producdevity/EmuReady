import Link from 'next/link'
import { Badge, Cover, RatingRail } from '@/components/ui'
import { getRatingColors } from '@/data/ratings'
import { countText } from '@/features/reports/browse/client/filters/filter-text'
import { type BrowseGame } from '@/features/reports/browse/shared/report-browse.schemas'
import { cn } from '@/lib/utils'
import { type ListingType } from '@/schemas/common'
import getGameImageUrl from '@/utils/images/getGameImageUrl'

const HARDWARE_TEXT: Record<
  ListingType,
  Record<NonNullable<BrowseGame['otherVerdict']>['hardware'], string>
> = {
  handheld: { all: 'All devices', own: 'My device' },
  pc: { all: 'All PCs', own: 'My PC' },
}

interface Props {
  game: BrowseGame
  ratingLabels: ReadonlyMap<number, string>
  type: ListingType
  preload?: boolean
}

export function GameCard(props: Props) {
  const { game } = props
  const other = game.otherVerdict
  const rating = game.rank === null ? undefined : props.ratingLabels.get(game.rank)
  const otherRating = other && props.ratingLabels.get(other.rank)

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
        {game.rank !== null && rating && (
          <>
            <span className={cn('font-semibold', getRatingColors(game.rank).text)}>{rating}</span>
            {', '}
          </>
        )}
        {game.reportCount === 0 ? 'No reports' : countText('report', game.reportCount)}
      </span>
      {other && otherRating && (
        <span className="block text-sm leading-5 text-soft">
          {`${HARDWARE_TEXT[props.type][other.hardware]}: ${otherRating}`}
        </span>
      )}
      {game.isPending && (
        <Badge variant="warning" size="sm" className="mt-1.5">
          Under review
        </Badge>
      )}
    </Link>
  )
}
