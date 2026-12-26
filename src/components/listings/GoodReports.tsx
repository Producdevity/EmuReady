import { type RatingShare } from '@/features/reports/shared/good-ratings'

/** "89 of 192 reports are Great or better". */
export function GoodReports(props: RatingShare) {
  const { good, total } = props

  return (
    <span className="tabular-nums">
      <strong className="font-bold">{good.toLocaleString('en')}</strong>
      {` of ${total.toLocaleString('en')} ${total === 1 ? 'report is' : 'reports are'} Great or better`}
    </span>
  )
}
