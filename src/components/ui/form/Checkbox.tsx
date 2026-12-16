import { type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Props extends Omit<ComponentProps<'input'>, 'type' | 'children'> {
  /** Makes the text part of the click area. Without it, pass `aria-label` or an outside label. */
  label?: ReactNode
}

export function Checkbox(props: Props) {
  const { label, className, ...inputProps } = props

  const box = (
    <input
      {...inputProps}
      type="checkbox"
      className={cn(
        'size-4 shrink-0 cursor-pointer rounded accent-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:size-6 dark:accent-blue-500',
        label === undefined && className,
      )}
    />
  )

  if (label === undefined) return box

  return (
    <label
      className={cn(
        'inline-flex cursor-pointer items-center gap-2 text-sm text-gray-700 has-disabled:cursor-not-allowed pointer-coarse:min-h-11 dark:text-gray-200',
        className,
      )}
    >
      {box}
      <span className="contents">{label}</span>
    </label>
  )
}
