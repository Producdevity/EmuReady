import { RatingRail } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type PerformanceRank } from '@/types/api'

interface Props {
  performance: { rank: PerformanceRank; label: string; description?: string | null }
  className?: string
}

export function RatingMark(props: Props) {
  const { performance } = props

  return (
    <div
      title={performance.description ?? undefined}
      className={cn('w-22 shrink-0', props.className)}
    >
      <p className="font-semibold">{performance.label}</p>
      <RatingRail rank={performance.rank} className="mt-0.5" />
    </div>
  )
}
