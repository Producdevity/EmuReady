import { RatingOverview } from '@/features/reports/ratings/client/RatingOverview'
import { type useReportRatings } from '@/features/reports/ratings/client/useReportRatings'

interface Props {
  /** What the other reports share with this one, for example "chip". */
  part: string
  ratings: ReturnType<typeof useReportRatings>
}

/** How games run on the same hardware in the approved reports. */
export function OtherReports(props: Props) {
  if (!props.ratings.total) return null

  return (
    <div className="mt-5.5">
      <h3 className="mb-2.5 font-semibold">{`Other reports on this ${props.part}`}</h3>
      <div className="rounded-xl bg-well p-4 shadow-sunken">
        <RatingOverview ratings={props.ratings} rows={4} dotsPerRow={4} />
      </div>
    </div>
  )
}
