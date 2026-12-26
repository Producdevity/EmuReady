'use client'

import { Badge } from '@/components/ui/Badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/Tooltip'

interface Props {
  isBanned: boolean
  label?: string
  className?: string
  tooltip?: string
}

export function BannedUserBadge(props: Props) {
  if (!props.isBanned) return null

  const badge = (
    <Badge state="bad" className={props.className}>
      {props.label ?? 'Banned user'}
    </Badge>
  )

  if (!props.tooltip) return badge

  return (
    <Tooltip>
      <TooltipTrigger>{badge}</TooltipTrigger>
      <TooltipContent>{props.tooltip}</TooltipContent>
    </Tooltip>
  )
}
