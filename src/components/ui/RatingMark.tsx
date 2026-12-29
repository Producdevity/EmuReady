import { cn } from '@/lib/utils'
import { type PerformanceRank } from '@/types/api'
import { RatingRail } from './RatingRail'

interface Props {
  performance: { rank: PerformanceRank; label: string; description?: string | null }
  className?: string
}

export function RatingMark(props: Props) {
  const { performance } = props

  return (
    <span
      title={performance.description ?? undefined}
      className={cn('block w-[4.625rem] shrink-0 text-left sm:w-22', props.className)}
    >
      <span className="block font-semibold">{performance.label}</span>
      <RatingRail rank={performance.rank} className="mt-0.5 w-full" />
    </span>
  )
}
