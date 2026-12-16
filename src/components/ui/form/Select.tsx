import { ChevronDown } from 'lucide-react'
import { type ChangeEvent, type ComponentProps, type ReactNode, useId } from 'react'
import { cn } from '@/lib/utils'
import { FieldShell, type FieldSize, getFieldControlClassName } from './FieldShell'

export interface SelectChoice<TValue extends string = string> {
  value: TValue
  label: string
}

interface Props<TValue extends string>
  extends Pick<
    ComponentProps<'select'>,
    | 'id'
    | 'name'
    | 'disabled'
    | 'required'
    | 'onBlur'
    | 'ref'
    | 'aria-describedby'
    | 'aria-invalid'
    | 'aria-required'
  > {
  label: string
  /** Keeps the label for screen readers only. */
  hideLabel?: boolean
  options: readonly SelectChoice<TValue>[]
  value: NoInfer<TValue> | '' | null | undefined
  onChange: (value: TValue) => void
  /** Shown while nothing is chosen. It can't be chosen: add an option for "All" or "None". */
  placeholder?: string
  size?: FieldSize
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
    placeholder,
    size,
    leftIcon,
    className,
    ...selectProps
  } = props

  const generatedId = useId()
  const id = selectProps.id ?? generatedId

  const isUnknownValue = Boolean(value) && !options.some((option) => option.value === value)

  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    const option = options.find((candidate) => candidate.value === event.target.value)
    if (option) onChange(option.value)
  }

  const field = (
    <FieldShell
      leftIcon={leftIcon}
      rightIcon={<ChevronDown className="size-4" aria-hidden="true" />}
      className={className}
    >
      <select
        {...selectProps}
        id={id}
        aria-label={hideLabel ? label : undefined}
        value={value ?? ''}
        onChange={handleChange}
        className={cn(
          getFieldControlClassName({ size, hasLeftIcon: Boolean(leftIcon), hasRightIcon: true }),
          'cursor-pointer appearance-none truncate [&>option]:bg-white [&>option]:text-gray-900 dark:[&>option]:bg-gray-800 dark:[&>option]:text-white',
        )}
      >
        {placeholder !== undefined && (
          <option value="" disabled hidden>
            {placeholder}
          </option>
        )}
        {/* Without this, the browser would show the first option as if it was chosen. */}
        {isUnknownValue && (
          <option value={value ?? ''} disabled hidden>
            Unavailable
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  )

  if (hideLabel) return field

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {field}
    </div>
  )
}
