import { type ReactNode, useId } from 'react'
import { Toggle } from './form/Toggle'

interface Props {
  label: string
  detail?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
}

/** One setting in a `List`. */
export function SwitchRow(props: Props) {
  const id = useId()
  const detailId = `${id}-detail`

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
      <Toggle
        checked={props.checked}
        onChange={props.onChange}
        aria-labelledby={id}
        aria-describedby={props.detail ? detailId : undefined}
      />
    </li>
  )
}
