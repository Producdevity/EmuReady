'use client'

import * as SwitchPrimitive from '@radix-ui/react-switch'
import { type ReactNode, useId } from 'react'
import { cn } from '@/lib/utils'
import { toggleStyles } from './toggle-styles'

interface Props {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  size?: keyof typeof toggleStyles.sizes
  className?: string
}

type Name =
  | { label: ReactNode; 'aria-label'?: never; 'aria-labelledby'?: never }
  | { label?: never; 'aria-label': string; 'aria-labelledby'?: never }
  | { label?: never; 'aria-label'?: never; 'aria-labelledby': string }

export function Toggle(props: Props & Name & { 'aria-describedby'?: string }) {
  const id = useId()
  const size = toggleStyles.sizes[props.size ?? 'md']

  const control = (
    <SwitchPrimitive.Root
      id={id}
      checked={props.checked}
      onCheckedChange={props.onChange}
      disabled={props.disabled}
      aria-label={props['aria-label']}
      aria-labelledby={props['aria-labelledby']}
      aria-describedby={props['aria-describedby']}
      className={cn(toggleStyles.track, size.track, props.label === undefined && props.className)}
    >
      <SwitchPrimitive.Thumb className={cn(toggleStyles.thumb, size.thumb)} />
    </SwitchPrimitive.Root>
  )

  if (props.label === undefined) return control

  return (
    <div className={cn('inline-flex items-center gap-3', props.className)}>
      {control}
      <label
        htmlFor={id}
        className={cn(
          'font-medium',
          props.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
        )}
      >
        {props.label}
      </label>
    </div>
  )
}
