import { type ReactNode, useId } from 'react'
import { MixedToggle } from './form/MixedToggle'
import { Toggle } from './form/Toggle'

interface Props {
  label: string
  detail?: ReactNode
  /** Mixed when the row stands for several settings that differ. */
  checked: boolean | 'mixed'
  /** Whether the row stands for several settings. */
  isGroup?: boolean
  onChange: (checked: boolean) => void
}

/** One setting in a `List`. */
export function SwitchRow(props: Props) {
  const id = useId()
  const detailId = `${id}-detail`
  const shared = {
    onChange: props.onChange,
    'aria-labelledby': id,
    'aria-describedby': props.detail ? detailId : undefined,
  }

  return (
    <li className="flex min-h-16 items-center gap-4 px-4 py-3 desk:px-5">
      <div className="min-w-0 flex-1">
        <p id={id} className="font-semibold">
          {props.label}
        </p>
        {props.detail && (
          <p id={detailId} className="text-sm text-soft">
            {props.detail}
          </p>
        )}
      </div>
      {props.isGroup ? (
        <MixedToggle checked={props.checked} {...shared} />
      ) : (
        <Toggle checked={props.checked === true} {...shared} />
      )}
    </li>
  )
}
