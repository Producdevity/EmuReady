import { type ReactNode, useId } from 'react'
import { cn } from '@/lib/utils'

interface ControlProps {
  id: string
  'aria-invalid': boolean
  'aria-describedby': string | undefined
}

interface Props {
  label: string
  hint?: ReactNode
  error?: string
  className?: string
  children: (control: ControlProps) => ReactNode
}

/** A label, one control and its hint or error, tied together for screen readers. */
export function FormField(props: Props) {
  const id = useId()
  const messageId = `${id}-message`
  const message = props.error ?? props.hint

  return (
    <div className={cn('min-w-0', props.className)}>
      <label htmlFor={id} className="mb-2 block font-medium">
        {props.label}
      </label>
      {props.children({
        id,
        'aria-invalid': Boolean(props.error),
        'aria-describedby': message ? messageId : undefined,
      })}
      {message && (
        <p id={messageId} className={cn('mt-2 text-sm', props.error ? 'text-danger' : 'text-soft')}>
          {message}
        </p>
      )}
    </div>
  )
}
