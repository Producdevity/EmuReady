import { type ComponentProps, type ReactNode, useId } from 'react'
import { cn } from '@/lib/utils'
import { type SelectChoice } from './combobox/ChoiceList'
import { ChoicePicker } from './combobox/ChoicePicker'
import { PickerTrigger } from './combobox/PickerField'

export type { SelectChoice } from './combobox/ChoiceList'

interface Props<TValue extends string> extends Pick<
  ComponentProps<'button'>,
  'id' | 'disabled' | 'ref' | 'aria-describedby' | 'aria-invalid' | 'aria-required'
> {
  label: string
  /** Keeps the label for screen readers only. */
  hideLabel?: boolean
  options: readonly SelectChoice<TValue>[]
  value: NoInfer<TValue> | '' | null | undefined
  onChange: (value: TValue) => void
  onBlur?: () => void
  /** Shown while nothing is chosen. It can't be chosen: add an option for "All" or "None". */
  placeholder?: string
  size?: 'sm' | 'md'
  leftIcon?: ReactNode
  className?: string
}

/** A choice from a short, fixed list. Use `Autocomplete` for long lists or lists from the server. */
export function Select<TValue extends string>(props: Props<TValue>) {
  const {
    label,
    hideLabel,
    options,
    value,
    onChange,
    onBlur,
    placeholder,
    size,
    className,
    ...buttonProps
  } = props

  const generatedId = useId()
  const id = buttonProps.id ?? generatedId
  const selected = options.find((option) => option.value === value)

  const field = (
    <ChoicePicker
      label={label}
      options={options}
      value={value}
      onChange={onChange}
      onClose={onBlur}
      renderTrigger={(trigger) => (
        <PickerTrigger
          {...buttonProps}
          {...trigger}
          id={id}
          aria-label={hideLabel ? label : undefined}
          text={selected?.label ?? null}
          placeholder={value ? 'Unavailable' : (placeholder ?? '')}
          className={cn(
            size === 'sm' &&
              'min-h-10 text-[0.9375rem] pointer-coarse:min-h-11 pointer-coarse:text-base',
            className,
          )}
        />
      )}
    />
  )

  if (hideLabel) return field

  return (
    <div>
      <label htmlFor={id} className="mb-2 block font-medium">
        {label}
      </label>
      {field}
    </div>
  )
}
