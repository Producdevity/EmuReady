import { useId } from 'react'
import { Toggle } from '@/components/ui'
import { cn } from '@/lib/utils'

interface Props {
  label: string
  detail?: string | null
  checked: boolean
  onChange: (checked: boolean) => void
  /** `detail` says why. */
  disabled?: boolean
  className?: string
}

export function FilterSwitch(props: Props) {
  const id = useId()

  return (
    <label
      className={cn(
        'flex min-h-14.5 cursor-pointer items-center has-disabled:cursor-not-allowed gap-3 py-1.5 pr-4 pl-5 last:rounded-b-[inherit]',
        props.className,
      )}
    >
      <span className={cn('min-w-0 flex-1', props.disabled && 'text-soft')}>
        <span id={`${id}-label`} className="block text-[0.9375rem] leading-5 font-medium">
          {props.label}
        </span>
        {props.detail && (
          <span id={`${id}-detail`} className="block text-sm leading-5 text-soft">
            {props.detail}
          </span>
        )}
      </span>
      <Toggle
        checked={props.checked}
        onChange={props.onChange}
        disabled={props.disabled}
        aria-labelledby={`${id}-label`}
        aria-describedby={props.detail ? `${id}-detail` : undefined}
      />
    </label>
  )
}
