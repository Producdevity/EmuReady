import { RatingOverview } from '@/features/reports/ratings/client/RatingOverview'
import { useReportRatings } from '@/features/reports/ratings/client/useReportRatings'
import { formatCountLabel } from '@/utils/text'

interface Props {
  deviceId: string
}

/** How games run on this device in the approved reports. */
export function DeviceRatings(props: Props) {
  const ratings = useReportRatings({ deviceId: props.deviceId })
  if (!ratings.total) return null

  return (
    <div className="mt-6">
      <h3 className="mb-2.5 font-semibold">
        {`${formatCountLabel('approved report', ratings.total)} on this device`}
      </h3>
      <div className="rounded-xl bg-well p-4 shadow-sunken">
        <RatingOverview ratings={ratings} rows={4} dotsPerRow={4} />
      </div>
    </div>
  )
}
