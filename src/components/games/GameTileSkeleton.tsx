import { RatingRail } from '@/components/ui/RatingRail'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  tileRailClassName,
  tileRatingClassName,
  tileTextClassName,
  tileTextWithSystemClassName,
} from './game-tile'

interface Props {
  hasSystem?: boolean
}

/** A game card that loads. Everything stands where the card will have it. */
export function GameTileSkeleton(props: Props) {
  return (
    <div aria-hidden className="@container min-w-0">
      <Skeleton className="aspect-3/4 rounded-cover" />
      <RatingRail rank={null} className={tileRailClassName} />
      <div className={tileRatingClassName}>
        <Skeleton className="h-4 w-3/5 translate-y-0.5" />
      </div>
      <div className={props.hasSystem ? tileTextWithSystemClassName : tileTextClassName}>
        <Skeleton className="h-4 w-4/5 translate-y-0.5" />
        {props.hasSystem && <Skeleton className="mt-2.5 h-3.5 w-2/5" />}
      </div>
    </div>
  )
}
