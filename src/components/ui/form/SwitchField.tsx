import { type ReactNode, useId } from 'react'
import { cn } from '@/lib/utils'
import { MixedToggle } from './MixedToggle'
import { Toggle } from './Toggle'

interface Props {
  label: string
  /** What the switch changes. */
  hint?: ReactNode
  /** Mixed when the switch stands for several settings that differ. */
  checked: boolean | 'mixed'
  /** Whether the switch stands for several settings. */
  isGroup?: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  className?: string
}

/** A switch at the end of its own line, inside a form. */
export function SwitchField(props: Props) {
  const id = useId()
  const hintId = `${id}-hint`
  const shared = {
    onChange: props.onChange,
    'aria-labelledby': id,
    'aria-describedby': props.hint ? hintId : undefined,
  }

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
      {props.isGroup ? (
        <MixedToggle checked={props.checked} {...shared} />
      ) : (
        <Toggle checked={props.checked === true} disabled={props.disabled} {...shared} />
      )}
    </div>
  )
}
