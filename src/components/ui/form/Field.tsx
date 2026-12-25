import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  id: string
  label: string
  /** Stands behind the label, such as "required". */
  note?: string
  hint?: ReactNode
  error?: string
  /** For a control that names itself, such as a radio group: a label can't point at it. */
  isGroup?: boolean
  className?: string
  children: ReactNode
}

/** Pass the result of `getFieldControlProps` to the control inside. */
export function Field(props: Props) {
  const labelClassName = 'mb-2 block font-medium'
  const label = (
    <>
      {props.label}
      {props.note && (
        <>
          {' '}
          <span className="font-normal text-soft">{`(${props.note})`}</span>
        </>
      )}
    </>
  )

  return (
    <div className={cn('min-w-0', props.className)}>
      {props.isGroup ? (
        <p aria-hidden className={labelClassName}>
          {label}
        </p>
      ) : (
        <label htmlFor={props.id} className={labelClassName}>
          {label}
        </label>
      )}
      {props.children}
      {props.error && (
        <p id={`${props.id}-error`} className="mt-2 text-sm text-danger">
          {props.error}
        </p>
      )}
      {props.hint && (
        <p id={`${props.id}-hint`} className="mt-2 text-sm text-soft">
          {props.hint}
        </p>
      )}
    </div>
  )
}

interface Control extends Pick<Props, 'id' | 'hint' | 'error'> {
  isRequired?: boolean
}

export function getFieldControlProps(control: Control) {
  const descriptions = [
    control.error && `${control.id}-error`,
    control.hint && `${control.id}-hint`,
  ].filter(Boolean)

  return {
    id: control.id,
    'aria-required': control.isRequired,
    'aria-invalid': control.error ? true : undefined,
    'aria-describedby': descriptions.length > 0 ? descriptions.join(' ') : undefined,
  }
}
