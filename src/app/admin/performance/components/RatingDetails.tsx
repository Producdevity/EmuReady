import { countReports, type RatingEntry } from '@/app/admin/performance/performance-scale'
import { PlainDetails } from '@/components/admin'
import { Card, DetailRow } from '@/components/ui'

interface Props {
  rating: RatingEntry
}

/** The rating for people who can use the list but not change it. */
export function RatingDetails(props: Props) {
  const { rating } = props

  return (
    <Card>
      <h2 className="text-section">{rating.label}</h2>
      {rating.description && <p className="mt-1 text-soft">{rating.description}</p>}
      <PlainDetails className="mt-3">
        <DetailRow label="Rank">{rating.rank}</DetailRow>
        <DetailRow label="Reports">{countReports(rating).toLocaleString('en')}</DetailRow>
      </PlainDetails>
      <p className="mt-3.5 text-sm text-soft">You can look at ratings, but not change them.</p>
    </Card>
  )
}
