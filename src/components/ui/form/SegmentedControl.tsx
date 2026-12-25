'use client'

import { type LucideIcon } from 'lucide-react'
import { type ComponentProps, type Ref, useId } from 'react'
import {
  type ChoiceSize,
  choiceBarClassName,
  getChoiceItemClassName,
} from '@/components/ui/choice-bar'
import { ChoicePad } from '@/components/ui/ChoicePad'
import { cn } from '@/lib/utils'

export interface SegmentedControlOption<T extends string> {
  value: T
  label: string
  icon?: LucideIcon
  count?: number
}

interface Props<T extends string> extends Pick<
  ComponentProps<'div'>,
  'id' | 'onBlur' | 'aria-required' | 'aria-invalid' | 'aria-describedby'
> {
  /** Names the group for screen readers. */
  label: string
  options: readonly SegmentedControlOption<T>[]
  value: NoInfer<T> | null
  onChange: (value: T) => void
  className?: string
  size?: ChoiceSize
  ref?: Ref<HTMLInputElement>
}

export function SegmentedControl<T extends string>(props: Props<T>) {
  const name = useId()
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
        choiceBarClassName,
        'select-none print:hidden',
        props['aria-invalid'] && 'ring-2 ring-danger',
        props.className,
      )}
    >
      {props.options.map((option, index) => {
        const isSelected = props.value === option.value
        const Icon = option.icon

        return (
          <label
            key={option.value}
            className={cn(
              getChoiceItemClassName(isSelected, props.size),
              'has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-accent',
            )}
          >
            <input
              ref={index === focusedIndex ? props.ref : undefined}
              type="radio"
              name={name}
              value={option.value}
              checked={isSelected}
              onChange={() => props.onChange(option.value)}
              className="sr-only"
            />
            {isSelected && <ChoicePad layoutId={name} />}
            {Icon && <Icon aria-hidden className="size-4" />}
            {option.label}
            {option.count !== undefined && (
              <span className="font-medium text-soft tabular-nums">
                {option.count.toLocaleString('en')}
              </span>
            )}
          </label>
        )
      })}
    </div>
  )
}
