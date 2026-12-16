import { ChevronDown, X } from 'lucide-react'
import {
  type AriaAttributes,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { cn } from '@/lib/utils'

const OPENING_KEYS = ['Enter', ' ', 'ArrowDown', 'ArrowUp']

export interface PickerFieldProps {
  id?: string
  label?: string
  placeholder?: string
  leftIcon?: ReactNode
  disabled?: boolean
  className?: string
  ref?: Ref<HTMLButtonElement>
  onBlur?: () => void
  'aria-label'?: string
  'aria-required'?: AriaAttributes['aria-required']
  'aria-invalid'?: AriaAttributes['aria-invalid']
  'aria-describedby'?: string
}

interface TriggerProps extends ComponentProps<'button'> {
  text: string | null
  placeholder: string
  leftIcon?: ReactNode
  canClear: boolean
  /** Opens the picker from the keyboard, with the character that was typed. */
  onOpenWithKey: (typed: string) => void
}

/** The closed field. Radix passes the remaining button props through `asChild`. */
export function PickerTrigger(props: TriggerProps) {
  const { text, leftIcon, canClear, onOpenWithKey, placeholder, className, ...buttonProps } = props

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    buttonProps.onKeyDown?.(event)
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const isCharacter = event.key.length === 1 && event.key !== ' '
    if (!isCharacter && !OPENING_KEYS.includes(event.key)) return
    event.preventDefault()
    onOpenWithKey(isCharacter ? event.key : '')
  }

  return (
    <button
      {...buttonProps}
      type="button"
      role="combobox"
      aria-expanded={buttonProps['aria-expanded']}
      aria-controls={buttonProps['aria-controls']}
      onKeyDown={handleKeyDown}
      data-placeholder={text === null ? '' : undefined}
      className={cn(
        'flex min-h-10.5 w-full items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 py-2 text-left text-base text-gray-900 shadow-sm transition-colors hover:border-gray-400 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 data-[state=open]:border-blue-500 pointer-coarse:min-h-11.5 dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:hover:border-gray-500',
        'data-placeholder:text-gray-500 dark:data-placeholder:text-gray-400',
        'aria-invalid:border-red-300 aria-invalid:dark:border-red-600',
        canClear && 'pr-11',
        className,
      )}
    >
      {leftIcon && <span className="shrink-0 text-gray-400 dark:text-gray-500">{leftIcon}</span>}
      <span className="min-w-0 flex-1 truncate">{text ?? placeholder}</span>
      {!canClear && <ChevronDown aria-hidden className="size-4 shrink-0 text-gray-400" />}
    </button>
  )
}

interface ClearButtonProps {
  fieldId: string
  label: string
  onClick: () => void
}

export function PickerClearButton(props: ClearButtonProps) {
  function handleClick() {
    props.onClick()
    // This button disappears with the value, so the focus moves to the field.
    document.getElementById(props.fieldId)?.focus()
  }

  return (
    <button
      type="button"
      aria-label={props.label}
      onClick={handleClick}
      className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-gray-500 hover:text-gray-700 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none focus-visible:ring-inset dark:text-gray-400 dark:hover:text-gray-200"
    >
      <X className="size-4" />
    </button>
  )
}
