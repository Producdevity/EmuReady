import { cn } from '@/lib/utils'

interface Props {
  points: number
}

export function TrustChange(props: Props) {
  const { points } = props

  return (
    <span
      className={cn(
        'shrink-0 font-semibold tabular-nums',
        points > 0 && 'text-success',
        points < 0 && 'text-danger',
      )}
    >
      {points > 0 ? `+${points}` : points}
    </span>
  )
}
