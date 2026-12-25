import { type ReactNode, useId } from 'react'
import { cn } from '@/lib/utils'
import { Toggle } from './Toggle'

interface Props {
  label: string
  /** What the switch changes. */
  hint?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  className?: string
}

/** A switch at the end of its own line, inside a form. */
export function SwitchField(props: Props) {
  const id = useId()
  const hintId = `${id}-hint`

  return (
    <div className={cn('flex min-h-14 items-center gap-4 py-2 font-medium', props.className)}>
      <div className="min-w-0 flex-1">
        <p id={id}>{props.label}</p>
        {props.hint && (
          <p id={hintId} className="text-sm font-normal text-soft">
            {props.hint}
          </p>
        )}
      </div>
      <Toggle
        checked={props.checked}
        onChange={props.onChange}
        disabled={props.disabled}
        aria-labelledby={id}
        aria-describedby={props.hint ? hintId : undefined}
      />
    </div>
  )
}
