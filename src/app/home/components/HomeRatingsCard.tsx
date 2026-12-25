'use client'

import { RatingAnswer } from '@/features/reports/ratings/client/RatingAnswer'
import { RatingOverview } from '@/features/reports/ratings/client/RatingOverview'
import { type useReportRatings } from '@/features/reports/ratings/client/useReportRatings'
import { formatCountLabel } from '@/utils/text'

const LOADING = { counts: undefined, summary: undefined, total: undefined, isError: false }

interface Props {
  deviceName?: string
  /** Left out while they load. */
  ratings?: ReturnType<typeof useReportRatings>
}

export function HomeRatingsCard(props: Props) {
  const { deviceName, ratings = LOADING } = props

  return (
    <section
      aria-label="Handheld Reports by rating"
      className="rounded-card bg-well p-4.5 shadow-sunken-deep desk:p-6"
    >
      <h2 className="font-semibold">{deviceName ?? 'All devices'}</h2>
      <p className="min-h-6 text-soft tabular-nums">
        {ratings.total !== undefined && formatCountLabel('Handheld Report', ratings.total)}
      </p>
      <RatingOverview ratings={ratings} rows={9} dotsPerRow={3} className="mt-5" />
      <RatingAnswer
        ratings={ratings}
        emptyText={deviceName ? 'No reports for this device yet.' : 'No Handheld Reports yet.'}
        className="mt-4"
      />
    </section>
  )
}
