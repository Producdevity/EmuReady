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
        'relative inline-flex shrink-0 touch-area cursor-pointer items-center rounded-full bg-well px-0.75 shadow-sunken contrast-line data-[state=checked]:bg-fill-face data-[state=checked]:shadow-switch-on disabled:cursor-not-allowed disabled:bg-ink/5 disabled:bg-none disabled:shadow-none',
        size.track,
        props.label === undefined && props.className,
      )}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'pointer-events-none block rounded-full bg-switch-off shadow-knob transition-transform duration-280 ease-spring data-[state=checked]:bg-switch-on data-[state=checked]:shadow-knob-on data-disabled:bg-soft/50 data-disabled:bg-none data-disabled:shadow-none',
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
          props.disabled ? 'cursor-not-allowed text-soft' : 'cursor-pointer',
        )}
      >
        {props.label}
      </label>
    </div>
  )
}
