import { cn } from '@/lib/utils'
import { pluralize } from '@/utils/text'
import { ReportDate } from './ReportDate'

interface Props {
  count: number
  total: number
  newestAt: Date | null
}

/** A narrow `@container/facts` leaves out the word "reports". */
export function ReportFacts(props: Props) {
  const { count, total, newestAt } = props
  const isPart = count < total
  const amount = total.toLocaleString('en')

  return (
    <span className="tabular-nums">
      <span>{isPart ? `${count.toLocaleString('en')} of ${amount}` : amount}</span>
      <span className={cn(isPart && '@max-[22.5rem]/facts:sr-only')}>
        {` ${pluralize('report', total)}`}
      </span>
      {newestAt && (
        <span>
          {total === 1 ? ', ' : ', newest '}
          <ReportDate date={newestAt} />
        </span>
      )}
    </span>
  )
}
