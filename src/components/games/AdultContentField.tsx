import { useId } from 'react'
import { Toggle } from '@/components/ui'

interface Props {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

export function AdultContentField(props: Props) {
  const id = useId()

  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p id={id} className="font-medium">
          Adult content (18+)
        </p>
        <p id={`${id}-hint`} className="text-sm text-soft">
          Hidden unless a user turns on adult content
        </p>
      </div>
      <Toggle
        aria-labelledby={id}
        aria-describedby={`${id}-hint`}
        checked={props.checked}
        onChange={props.onChange}
        disabled={props.disabled}
      />
    </div>
  )
}
