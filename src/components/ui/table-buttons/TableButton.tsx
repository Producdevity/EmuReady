import { type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { type MouseEvent } from 'react'
import { isString } from 'remeda'
import { Tooltip } from '@/components/ui/Tooltip/Tooltip'
import { TooltipContent } from '@/components/ui/Tooltip/TooltipContent'
import { TooltipTrigger } from '@/components/ui/Tooltip/TooltipTrigger'
import { cn } from '@/lib/utils'
import { type XOR } from '@/types/utils'

const iconColors = {
  blue: 'text-accent',
  clear: 'text-soft',
  gray: 'text-soft',
  green: 'text-success',
  purple: 'text-rating-nothing-text',
  red: 'text-danger',
  yellow: 'text-rating-playable-text',
  orange: 'text-warning',
  indigo: 'text-accent',
}

interface CommonProps {
  title: string
  icon: LucideIcon
  color: keyof typeof iconColors
  isLoading?: boolean
  disabled?: boolean
}

interface LinkBehavior {
  href: string
  onClick?: never
}

interface ClickBehavior {
  onClick: (ev: MouseEvent<HTMLButtonElement>) => void
  href?: never
}

type Props = XOR<LinkBehavior, ClickBehavior> & CommonProps

export type TableButtonWrapperProps =
  | {
      onClick: (ev: MouseEvent<HTMLButtonElement>) => void
      href?: never
      title: string
      isLoading?: boolean
      disabled?: boolean
    }
  | {
      href: string
      onClick?: never
      title: string
      isLoading?: boolean
      disabled?: boolean
    }

export function TableButton(props: Props) {
  const Icon = props.icon
  const className = cn(
    'inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-button-sm transition-[background-color,box-shadow] hover:bg-accent-soft active:bg-well active:shadow-sunken pointer-coarse:size-11',
    iconColors[props.color],
    props.disabled && 'cursor-not-allowed bg-ink/5 text-soft',
    props.isLoading && 'cursor-wait',
  )

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {'href' in props && isString(props.href) ? (
          <Link
            href={props.href}
            aria-label={props.title}
            aria-disabled={props.disabled || undefined}
            className={className}
            title={props.title}
          >
            <Icon aria-hidden className="size-4" />
          </Link>
        ) : (
          <button
            type="button"
            aria-label={props.title}
            className={className}
            disabled={props.disabled}
            aria-disabled={props.isLoading || undefined}
            title={props.title}
            onClick={props.isLoading ? undefined : props.onClick}
          >
            <Icon aria-hidden className="size-4" />
          </button>
        )}
      </TooltipTrigger>
      <TooltipContent side="top">{props.title}</TooltipContent>
    </Tooltip>
  )
}
