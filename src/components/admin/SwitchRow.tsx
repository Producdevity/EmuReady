import { useId } from 'react'
import { Toggle } from '@/components/ui'

interface Props {
  label: string
  /** What the switch changes. */
  hint?: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

/** A switch at the end of its own line, inside a form. */
export function SwitchRow(props: Props) {
  const id = useId()

  return (
    <div className="flex min-h-14 items-center gap-4 py-2">
      <div className="min-w-0 flex-1">
        <p id={`${id}-label`} className="font-medium">
          {props.label}
        </p>
        {props.hint && (
          <p id={`${id}-hint`} className="text-sm text-soft">
            {props.hint}
          </p>
        )}
      </div>
      <Toggle
        checked={props.checked}
        onChange={props.onChange}
        disabled={props.disabled}
        aria-labelledby={`${id}-label`}
        aria-describedby={props.hint ? `${id}-hint` : undefined}
      />
    </div>
  )
}
