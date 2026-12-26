'use client'

import * as SwitchPrimitive from '@radix-ui/react-switch'
import { type ReactNode, useId } from 'react'
import { cn } from '@/lib/utils'
import styles from './toggle.module.css'

const sizeClasses = {
  sm: '[--height:--spacing(6)] [--thumb:--spacing(4.5)] [--width:--spacing(10.5)]',
  md: '[--height:--spacing(8)] [--thumb:--spacing(6.5)] [--width:--spacing(13.5)]',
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
        'relative shrink-0 touch-area cursor-pointer rounded-full bg-well shadow-sunken contrast-line disabled:cursor-not-allowed disabled:bg-ink/5 disabled:shadow-none',
        styles.track,
        sizeClasses[props.size ?? 'md'],
        props.label === undefined && props.className,
      )}
    >
      {!props.disabled && <span className={cn(styles.fill, 'bg-fill-face shadow-switch-on')} />}
      <SwitchPrimitive.Thumb
        className={cn(
          styles.thumb,
          'bg-knob-face shadow-knob data-disabled:bg-soft/50 data-disabled:bg-none data-disabled:shadow-none',
        )}
      >
        {!props.disabled && (
          <span className={styles.dish}>
            <span className={styles.dot} />
          </span>
        )}
      </SwitchPrimitive.Thumb>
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
