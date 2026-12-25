import { BadgeCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tooltip } from './Tooltip/Tooltip'
import { TooltipContent } from './Tooltip/TooltipContent'
import { TooltipTrigger } from './Tooltip/TooltipTrigger'

interface Props {
  className?: string
  size?: 'sm' | 'md'
  showText?: boolean
}

export function VerifiedDeveloperBadge(props: Props) {
  const isSmall = props.size === 'sm'
  const className = cn(
    'inline-flex items-center gap-1 font-medium text-accent',
    isSmall ? 'text-xs' : 'text-sm',
    props.className,
  )
  const icon = <BadgeCheck aria-hidden className={isSmall ? 'size-3.5' : 'size-4'} />

  if (props.showText) {
    return (
      <span className={className}>
        {icon}
        Verified Developer
      </span>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={className}>
          {icon}
          <span className="sr-only">Verified Developer</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>Verified Developer</TooltipContent>
    </Tooltip>
  )
}
