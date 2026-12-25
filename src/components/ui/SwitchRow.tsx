import { type ReactNode } from 'react'
import { SwitchField } from './form/SwitchField'

interface Props {
  label: string
  detail?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
}

/** One setting in a `List`. */
export function SwitchRow(props: Props) {
  const { detail, ...field } = props

  return (
    <li>
      <SwitchField
        {...field}
        hint={detail}
        className="min-h-16 px-4 py-3 font-semibold desk:px-5"
      />
    </li>
  )
}
