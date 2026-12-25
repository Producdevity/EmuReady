import { getRatingColors } from '@/data/ratings'
import { cn } from '@/lib/utils'
import { type PerformanceRank } from '@/types/api'
import { Badge } from './Badge'
import { Tooltip } from './Tooltip/Tooltip'
import { TooltipContent } from './Tooltip/TooltipContent'
import { TooltipTrigger } from './Tooltip/TooltipTrigger'

interface Props {
  rank: PerformanceRank
  label: string
  pill?: boolean
  description?: string | null
  className?: string
}

export function PerformanceBadge(props: Props) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn('flex items-center justify-center', props.className)}>
          <Badge
            className={cn('font-semibold', getRatingColors(props.rank).text)}
            pill={props.pill}
          >
            {props.label}
          </Badge>
        </span>
      </TooltipTrigger>
      <TooltipContent>{props.description ?? 'No description available'}</TooltipContent>
    </Tooltip>
  )
}
