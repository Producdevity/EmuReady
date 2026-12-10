import { type FocusEvent, type ReactNode, useEffect, useRef } from 'react'
import { SelectedItemCard } from './SelectedItemCard'

interface Props {
  id: string
  label: string
  errorMessage?: string
  /** The chosen item. It takes the place of the field until it is cleared. */
  selected?: Omit<Parameters<typeof SelectedItemCard>[0], 'label'> | null
  children: ReactNode
}

export function SelectorField(props: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const hasFocus = useRef(false)
  const isSelected = Boolean(props.selected)

  // Focus would be lost when the field and the card replace each other.
  useEffect(() => {
    if (!hasFocus.current) return
    containerRef.current?.querySelector<HTMLElement>('button, select')?.focus()
  }, [isSelected])

  function handleBlur(event: FocusEvent) {
    if (event.relatedTarget) hasFocus.current = false
  }

  return (
    <div
      ref={containerRef}
      onFocus={() => {
        hasFocus.current = true
      }}
      onBlur={handleBlur}
    >
      {isSelected ? (
        <p className="mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">{props.label}</p>
      ) : (
        <label
          htmlFor={props.id}
          className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          {props.label}
        </label>
      )}
      {props.selected ? (
        <SelectedItemCard label={props.label} {...props.selected} />
      ) : (
        props.children
      )}
      {props.errorMessage && (
        <p id={`${props.id}-error`} className="mt-1 text-xs text-red-500">
          {props.errorMessage}
        </p>
      )}
    </div>
  )
}

/** Connects the field inside a `SelectorField` to its label and error. */
export function getSelectorFieldProps(field: Pick<Props, 'id' | 'label' | 'errorMessage'>) {
  return {
    id: field.id,
    'aria-label': field.label,
    'aria-required': true,
    'aria-invalid': field.errorMessage ? true : undefined,
    'aria-describedby': field.errorMessage ? `${field.id}-error` : undefined,
  }
}
