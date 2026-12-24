import { CheckCircle, XCircle } from 'lucide-react'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui'
import { cn } from '@/lib/utils'

export function ViewerVote(props: { vote: boolean | null }) {
  if (props.vote === null) return null
  const label = props.vote ? 'You confirmed this report' : 'You marked this report as inaccurate'
  const Icon = props.vote ? CheckCircle : XCircle

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="relative">
          <Icon
            aria-hidden
            className={cn(
              'h-4 w-4 shrink-0',
              props.vote ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400',
            )}
          />
          <span className="sr-only">{label}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
