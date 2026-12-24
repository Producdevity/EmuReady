'use client'

import { type PropsWithChildren } from 'react'
import { cn } from '@/lib/utils'

export type BadgeSize = 'sm' | 'md' | 'lg'
export type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'primary'

const variantClasses: Record<BadgeVariant, string> = {
  default: 'text-soft',
  primary: 'text-accent',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  info: 'text-ink',
}

const sizeClasses: Record<BadgeSize, string> = {
  sm: 'min-h-5.5 px-2 text-xs',
  md: 'min-h-6.5 px-2.5 text-[0.84375rem]',
  lg: 'min-h-8 px-3 text-sm',
}

interface Props extends PropsWithChildren {
  variant?: BadgeVariant
  size?: BadgeSize
  className?: string
  pill?: boolean
  onClick?: () => void
}

export function Badge(props: Props) {
  const className = cn(
    'inline-flex items-center justify-center bg-well py-0.5 text-center font-medium',
    props.onClick && 'cursor-pointer hover:text-ink',
    props.pill ? 'rounded-full' : 'rounded-tag',
    variantClasses[props.variant ?? 'default'],
    sizeClasses[props.size ?? 'md'],
    props.className,
  )

  if (props.onClick) {
    return (
      <button type="button" onClick={props.onClick} className={className}>
        {props.children}
      </button>
    )
  }

  return <span className={className}>{props.children}</span>
}
