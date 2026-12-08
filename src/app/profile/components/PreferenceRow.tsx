import { useId } from 'react'
import { AnimatedToggle } from '@/components/ui'

interface Props {
  label: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
  disabled: boolean
}

function PreferenceRow(props: Props) {
  const id = useId()
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex-1 min-w-0">
        <h4 id={`${id}-label`} className="text-sm font-medium text-gray-900 dark:text-white">
          {props.label}
        </h4>
        <p id={`${id}-description`} className="text-xs text-gray-600 dark:text-gray-400">
          {props.description}
        </p>
      </div>
      <AnimatedToggle
        checked={props.checked}
        onChange={props.onChange}
        size="sm"
        disabled={props.disabled}
        labelledBy={`${id}-label`}
        describedBy={`${id}-description`}
      />
    </div>
  )
}

export default PreferenceRow
