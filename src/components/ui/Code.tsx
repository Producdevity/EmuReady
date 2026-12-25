'use client'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui'
import { cn } from '@/lib/utils'
import { copyToClipboard } from '@/utils/copyToClipboard'

interface Props {
  label: string | number
  value?: string | number
  hideTooltip?: boolean
  maxLength?: number
  className?: string
}

export function Code(props: Props) {
  const stringifiedLabel = typeof props.label === 'number' ? props.label.toString() : props.label

  const label = props.maxLength
    ? stringifiedLabel.length > props.maxLength
      ? `${stringifiedLabel.slice(0, props.maxLength)}…`
      : stringifiedLabel
    : stringifiedLabel

  const Content = (
    <button
      type="button"
      onClick={() => copyToClipboard(props.value ?? props.label)}
      className="cursor-pointer text-left"
    >
      <code
        className={cn(
          'cursor-pointer rounded-tag bg-well px-2 py-1 text-xs text-ink',
          props.className,
        )}
      >
        {label}
      </code>
    </button>
  )

  return props.hideTooltip ? (
    Content
  ) : (
    <Tooltip>
      <TooltipTrigger asChild>{Content}</TooltipTrigger>
      <TooltipContent>
        Click to copy <strong>{props.value ?? props.label}</strong> to clipboard
      </TooltipContent>
    </Tooltip>
  )
}
