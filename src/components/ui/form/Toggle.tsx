'use client'

import * as SwitchPrimitive from '@radix-ui/react-switch'
import { type ReactNode, useId } from 'react'
import { cn } from '@/lib/utils'

const sizeClasses = {
  sm: { track: 'h-6 w-10.5', thumb: 'size-4.5 data-[state=checked]:translate-x-4.5' },
  md: { track: 'h-7.5 w-13', thumb: 'size-6 data-[state=checked]:translate-x-5.5' },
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
        'relative inline-flex shrink-0 cursor-pointer items-center rounded-full bg-well px-0.75 shadow-sunken transition-colors after:absolute after:top-1/2 after:left-1/2 after:size-full after:-translate-1/2 after:content-[""] disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-fill data-[state=checked]:shadow-none pointer-coarse:after:size-11',
        size.track,
        props.label === undefined && props.className,
      )}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'pointer-events-none block rounded-full bg-switch-face shadow-low transition-transform duration-280 ease-spring',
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
          'font-medium',
          props.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
        )}
      >
        {props.label}
      </label>
    </div>
  )
}
