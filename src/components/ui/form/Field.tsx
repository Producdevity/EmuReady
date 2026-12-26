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
  /** Puts the control next to the label where there is room. */
  isRow?: boolean
  className?: string
  children: ReactNode
}

/** Pass the result of `getFieldControlProps` to the control inside. */
export function Field(props: Props) {
  const labelClassName = cn('block font-medium', !props.isRow && 'mb-2')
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

  const labelElement = props.isGroup ? (
    <p aria-hidden className={labelClassName}>
      {label}
    </p>
  ) : (
    <label htmlFor={props.id} className={labelClassName}>
      {label}
    </label>
  )
  const hint = props.hint && (
    <p id={`${props.id}-hint`} className={cn('text-sm text-soft', !props.isRow && 'mt-2')}>
      {props.hint}
    </p>
  )
  const control = (
    <>
      {props.children}
      {props.error && (
        <p id={`${props.id}-error`} className="mt-2 text-sm text-danger">
          {props.error}
        </p>
      )}
    </>
  )

  if (props.isRow) {
    return (
      <div
        className={cn(
          'grid grid-cols-1 items-center gap-x-5 gap-y-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]',
          props.className,
        )}
      >
        <div className="min-w-0">
          {labelElement}
          {hint}
        </div>
        <div className="min-w-0">{control}</div>
      </div>
    )
  }

  return (
    <div className={cn('min-w-0', props.className)}>
      {labelElement}
      {control}
      {hint}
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
