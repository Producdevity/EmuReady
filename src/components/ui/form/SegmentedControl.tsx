'use client'

import { type ComponentProps, type ReactNode, type Ref, useId } from 'react'
import { cn } from '@/lib/utils'

const sizeClasses = {
  sm: 'h-8 text-xs pointer-coarse:h-11 pointer-coarse:text-sm',
  md: 'h-11 text-sm', // Match the height of other filter elements
  lg: 'h-12 text-base',
}

const paddingClasses = {
  sm: 'px-2',
  md: 'px-3',
  lg: 'px-4',
}

export interface SegmentedControlOption<T extends string> {
  value: T
  label: string
  icon?: ReactNode
}

interface Props<T extends string>
  extends Pick<
    ComponentProps<'div'>,
    'id' | 'onBlur' | 'aria-required' | 'aria-invalid' | 'aria-describedby'
  > {
  /** Names the group for screen readers. */
  label: string
  options: readonly SegmentedControlOption<T>[]
  /** `null` while nothing is chosen. */
  value: NoInfer<T> | null
  onChange: (value: T) => void
  className?: string
  size?: 'sm' | 'md' | 'lg'
  /** The option that takes the keyboard focus. */
  ref?: Ref<HTMLInputElement>
}

/** One choice from two to four short options that are all visible. */
export function SegmentedControl<T extends string>(props: Props<T>) {
  const name = useId()
  const size = props.size ?? 'md'
  const focusedIndex = Math.max(
    0,
    props.options.findIndex((option) => option.value === props.value),
  )

  return (
    <div
      id={props.id}
      role="radiogroup"
      aria-label={props.label}
      aria-required={props['aria-required']}
      aria-invalid={props['aria-invalid']}
      aria-describedby={props['aria-describedby']}
      onBlur={props.onBlur}
      className={cn(
        'relative inline-grid gap-1 rounded-xl bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm p-1',
        props['aria-invalid'] && 'border-red-500 dark:border-red-500',
        sizeClasses[size],
        props.className,
      )}
      style={{ gridTemplateColumns: `repeat(${props.options.length}, minmax(0, 1fr))` }}
    >
      {props.options.map((option, index) => (
        <label
          key={option.value}
          className={cn(
            'relative flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-transparent font-medium transition-colors duration-200 has-focus-visible:outline-2 has-focus-visible:outline-blue-500 has-disabled:cursor-not-allowed has-disabled:opacity-50',
            paddingClasses[size],
            props.value === option.value
              ? 'bg-white dark:bg-gray-700 shadow-sm border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200',
          )}
        >
          <input
            ref={index === focusedIndex ? props.ref : undefined}
            type="radio"
            name={name}
            value={option.value}
            checked={props.value === option.value}
            onChange={() => props.onChange(option.value)}
            className="sr-only"
          />
          {option.icon && <span className="flex-shrink-0">{option.icon}</span>}
          <span className="whitespace-nowrap">{option.label}</span>
        </label>
      ))}
    </div>
  )
}
