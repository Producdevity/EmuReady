import { useId } from 'react'
import { AnimatedToggle } from '@/components/ui'

interface Props {
  label: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
}

function ToggleRow(props: Props) {
  const id = useId()
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <h3 id={`${id}-label`} className="font-medium text-gray-900 dark:text-white">
          {props.label}
        </h3>
        <p id={`${id}-description`} className="text-sm text-gray-600 dark:text-gray-400">
          {props.description}
        </p>
      </div>
      <AnimatedToggle
        checked={props.checked}
        onChange={props.onChange}
        disabled={props.disabled}
        labelledBy={`${id}-label`}
        describedBy={`${id}-description`}
      />
    </div>
  )
}

export default ToggleRow
