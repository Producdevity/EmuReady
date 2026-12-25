import { ChevronDown } from 'lucide-react'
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

interface Props extends ComponentProps<'button'> {
  text: string | null
  placeholder: string
  leftIcon?: ReactNode
  canClear: boolean
  onOpenWithKey: (typed: string) => void
}

/** Radix passes the remaining button props through `asChild`. */
export function PickerTrigger(props: Props) {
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
        'flex min-h-12 w-full cursor-pointer items-center gap-2.5 rounded-field bg-well px-4 py-1 text-left font-medium shadow-sunken contrast-line aria-invalid:ring-2 aria-invalid:ring-danger focus-visible:ring-[2.5px] focus-visible:ring-accent focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-ink/5 disabled:text-soft disabled:shadow-none data-placeholder:text-soft data-[state=open]:ring-[2.5px] data-[state=open]:ring-accent',
        className,
      )}
    >
      {leftIcon && <span className="shrink-0 text-soft">{leftIcon}</span>}
      <span className="line-clamp-2 min-w-0 flex-1 leading-5 wrap-anywhere">
        {text ?? placeholder}
      </span>
      <ChevronDown className={cn('size-4 shrink-0 text-soft', canClear && 'invisible')} />
    </button>
  )
}
