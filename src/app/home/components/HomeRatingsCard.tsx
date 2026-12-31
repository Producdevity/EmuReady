'use client'

import { RatingAnswer } from '@/features/reports/ratings/client/RatingAnswer'
import { RatingOverview } from '@/features/reports/ratings/client/RatingOverview'
import { type useReportRatings } from '@/features/reports/ratings/client/useReportRatings'
import { cn } from '@/lib/utils'
import { formatCountLabel } from '@/utils/text'

const LOADING = { counts: undefined, total: undefined, isError: false }

interface Props {
  hasDevice?: boolean
  ratings?: ReturnType<typeof useReportRatings>
}

export function HomeRatingsCard(props: Props) {
  const { hasDevice, ratings = LOADING } = props

  return (
    <section
      aria-label="Handheld Reports by rating"
      className="rounded-card bg-well p-4 shadow-sunken-deep desk:p-6"
    >
      {!hasDevice && <h2 className="text-sm leading-5 text-soft">All devices</h2>}
      <p className="min-h-6 font-semibold tabular-nums">
        {ratings.total !== undefined && formatCountLabel('Handheld Report', ratings.total)}
      </p>
      <RatingOverview ratings={ratings} rows={9} dotsPerRow={3} className="mt-5" />
      <RatingAnswer
        ratings={ratings}
        emptyText={hasDevice ? 'No reports for this device yet.' : 'No Handheld Reports yet.'}
        className={cn('mt-4', hasDevice && 'min-h-7')}
      />
    </section>
  )
}
