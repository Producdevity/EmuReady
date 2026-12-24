import { useId } from 'react'
import { Toggle } from '@/components/ui'
import { cn } from '@/lib/utils'

interface Props {
  label: string
  detail?: string | null
  checked: boolean
  onChange: (checked: boolean) => void
  className?: string
}

export function FilterSwitch(props: Props) {
  const id = useId()

  return (
    <label
      className={cn(
        'flex min-h-12.5 cursor-pointer items-center gap-3 py-2 pr-4 pl-5 last:rounded-b-[inherit]',
        props.className,
      )}
    >
      <span className="min-w-0 flex-1">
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
        aria-labelledby={`${id}-label`}
        aria-describedby={props.detail ? `${id}-detail` : undefined}
      />
    </label>
  )
}
