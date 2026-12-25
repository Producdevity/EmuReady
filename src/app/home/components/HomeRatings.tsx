'use client'

import { useHomeDevice } from '@/app/home/useHomeDevice'
import { RatingAnswer } from '@/features/reports/ratings/client/RatingAnswer'
import { RatingOverview } from '@/features/reports/ratings/client/RatingOverview'
import { useReportRatings } from '@/features/reports/ratings/client/useReportRatings'
import { brandedName } from '@/utils/hardware-label'
import { formatCountLabel } from '@/utils/text'

export function HomeRatings() {
  const { device, isPending } = useHomeDevice()
  const ratings = useReportRatings({ deviceId: device?.id }, !isPending)

  return (
    <section
      aria-label="Handheld Reports by rating"
      className="rounded-card bg-well p-4.5 shadow-sunken-deep desk:p-6"
    >
      <h2 className="font-semibold">{device ? brandedName(device) : 'All devices'}</h2>
      <p className="min-h-6 text-soft tabular-nums">
        {ratings.total !== undefined && formatCountLabel('Handheld Report', ratings.total)}
      </p>
      <RatingOverview ratings={ratings} rows={9} dotsPerRow={3} className="mt-5" />
      <RatingAnswer
        ratings={ratings}
        emptyText={device ? 'No reports for this device yet.' : 'No Handheld Reports yet.'}
        className="mt-4"
      />
    </section>
  )
}
