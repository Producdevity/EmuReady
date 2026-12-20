'use client'

import { Badge, type BadgeSize } from '@/components/ui/Badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/Tooltip'

interface Props {
  isBanned: boolean
  label?: string
  size?: BadgeSize
  className?: string
  tooltip?: string
}

export function BannedUserBadge(props: Props) {
  if (!props.isBanned) return null

  const badge = (
    <Badge variant="danger" size={props.size ?? 'sm'} className={props.className}>
      {props.label ?? 'BANNED USER'}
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
