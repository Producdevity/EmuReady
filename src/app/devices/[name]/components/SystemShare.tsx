import { goodPercentage, reportCountOf } from '@/components/catalog/good-share'
import { RatingDots } from '@/features/reports/browse/client/panels/RatingDots'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { formatCountLabel } from '@/utils/text'

interface Props {
  /** Whose reports these are, where two devices are compared. */
  name?: string
  /** Null without reports. */
  ratings: RatingCounts | null
}

export function SystemShare(props: Props) {
  const { ratings } = props

  return (
    <div>
      {props.name && <p className="mb-1.5 truncate text-sm text-soft">{props.name}</p>}
      {ratings ? (
        <>
          <RatingDots ratings={ratings} shownRatings={[]} />
          <p className="mt-1.5 flex justify-between gap-3 text-[0.9375rem] leading-5 text-soft tabular-nums">
            <span className="font-semibold text-ink">
              {goodPercentage(ratings)}
              <span className="sr-only"> Great or better</span>
            </span>
            <span>{formatCountLabel('report', reportCountOf(ratings))}</span>
          </p>
        </>
      ) : (
        <p className="flex min-h-13 items-center text-soft">No reports</p>
      )}
    </div>
  )
}
