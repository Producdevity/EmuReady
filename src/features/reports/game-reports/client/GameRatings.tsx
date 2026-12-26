import { RatingMatrix } from '@/components/ui'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { useGameRatings } from './useGameRatings'

interface Props {
  ratings: RatingCounts
}

/** For a phone. A wide screen has the dots in the filters beside the reports. */
export function GameRatings(props: Props) {
  return (
    <RatingMatrix
      ratings={useGameRatings(props.ratings)}
      rows={6}
      className="mt-4 w-full max-w-none rounded-card bg-well p-3 shadow-sunken desk:hidden"
    />
  )
}
