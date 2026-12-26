import { BadgeCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from './Badge'
import { Tooltip } from './Tooltip/Tooltip'
import { TooltipContent } from './Tooltip/TooltipContent'
import { TooltipTrigger } from './Tooltip/TooltipTrigger'

interface Props {
  className?: string
  showText?: boolean
}

export function VerifiedDeveloperBadge(props: Props) {
  if (props.showText) {
    return (
      <Badge className={props.className}>
        <BadgeCheck aria-hidden className="text-accent" />
        Verified Developer
      </Badge>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn('inline-flex items-center text-accent', props.className)}>
          <BadgeCheck aria-hidden className="size-3.5" />
          <span className="sr-only">Verified Developer</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>Verified Developer</TooltipContent>
    </Tooltip>
  )
}
