'use client'

import * as SwitchPrimitive from '@radix-ui/react-switch'
import { type ReactNode, useId } from 'react'
import { cn } from '@/lib/utils'

const sizeClasses = {
  sm: { track: 'h-5 w-9', thumb: 'size-4 data-[state=checked]:translate-x-4' },
  md: { track: 'h-6 w-11', thumb: 'size-5 data-[state=checked]:translate-x-5' },
}

interface Props {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  size?: keyof typeof sizeClasses
  className?: string
}

type Name =
  | { label: ReactNode; 'aria-label'?: never; 'aria-labelledby'?: never }
  | { label?: never; 'aria-label': string; 'aria-labelledby'?: never }
  | { label?: never; 'aria-label'?: never; 'aria-labelledby': string }

export function Toggle(props: Props & Name & { 'aria-describedby'?: string }) {
  const id = useId()
  const size = sizeClasses[props.size ?? 'md']

  const control = (
    <SwitchPrimitive.Root
      id={id}
      checked={props.checked}
      onCheckedChange={props.onChange}
      disabled={props.disabled}
      aria-label={props['aria-label']}
      aria-labelledby={props['aria-labelledby']}
      aria-describedby={props['aria-describedby']}
      className={cn(
        // The pseudo-element makes the touch area at least 44px high and wide.
        'relative inline-flex shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent bg-gray-300 transition-colors after:absolute after:top-1/2 after:left-1/2 after:size-full after:-translate-1/2 after:content-[""] focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-blue-600 pointer-coarse:after:size-11 dark:bg-gray-600 dark:ring-offset-gray-900 dark:data-[state=checked]:bg-blue-500',
        size.track,
        props.label === undefined && props.className,
      )}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'pointer-events-none block rounded-full bg-white shadow transition-transform motion-reduce:transition-none',
          size.thumb,
        )}
      />
    </SwitchPrimitive.Root>
  )

  if (props.label === undefined) return control

  return (
    <div className={cn('inline-flex items-center gap-3', props.className)}>
      {control}
      <label
        htmlFor={id}
        className={cn(
          'text-sm font-medium text-gray-900 dark:text-gray-200',
          props.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
        )}
      >
        {props.label}
      </label>
    </div>
  )
}
