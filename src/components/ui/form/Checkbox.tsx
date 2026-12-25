import { Check } from 'lucide-react'
import { type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Props extends Omit<ComponentProps<'input'>, 'type' | 'children'> {
  /** Makes the text part of the click area. Without it, pass `aria-label` or an outside label. */
  label?: ReactNode
}

export function Checkbox(props: Props) {
  const { label, className, ...inputProps } = props

  const box = (
    <span className={cn('inline-grid size-6 shrink-0', label === undefined && className)}>
      <input
        {...inputProps}
        type="checkbox"
        className="peer col-start-1 row-start-1 size-6 cursor-pointer appearance-none rounded-sm border-[1.5px] border-control-edge bg-well shadow-sunken transition-colors checked:border-fill checked:bg-fill checked:shadow-none disabled:cursor-not-allowed disabled:border-transparent disabled:bg-ink/5 disabled:shadow-none"
      />
      <Check
        aria-hidden
        strokeWidth={3.4}
        className="pointer-events-none relative col-start-1 row-start-1 size-4 place-self-center text-on-fill opacity-0 peer-checked:opacity-100 peer-disabled:text-soft"
      />
    </span>
  )

  if (label === undefined) return box

  return (
    <label
      className={cn(
        'inline-flex cursor-pointer items-center gap-2.5 has-disabled:cursor-not-allowed pointer-coarse:min-h-11',
        className,
      )}
    >
      {box}
      <span className="contents">{label}</span>
    </label>
  )
}
