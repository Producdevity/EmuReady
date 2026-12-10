import { type ReactNode, useId } from 'react'

interface ControlProps {
  id: string
  'aria-invalid': boolean
  'aria-describedby': string | undefined
}

interface Props {
  label: string
  hint?: string
  error?: string
  children: (control: ControlProps) => ReactNode
}

export function FormField(props: Props) {
  const id = useId()
  const messageId = `${id}-message`
  const message = props.error ?? props.hint

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {props.label}
      </label>
      {props.children({
        id,
        'aria-invalid': Boolean(props.error),
        'aria-describedby': message ? messageId : undefined,
      })}
      {message && (
        <p
          id={messageId}
          className={
            props.error
              ? 'mt-1 text-sm text-red-600 dark:text-red-400'
              : 'mt-1 text-sm text-gray-500 dark:text-gray-400'
          }
        >
          {message}
        </p>
      )}
    </div>
  )
}
