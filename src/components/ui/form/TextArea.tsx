import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { FieldShell, type FieldSize, getFieldControlClassName } from './FieldShell'

interface Props extends Omit<ComponentProps<'textarea'>, 'children'> {
  size?: FieldSize
  inputClassName?: string
}

/** `className` styles the field's border box, `inputClassName` the text inside it. */
export function TextArea(props: Props) {
  const { size, className, inputClassName, ...textAreaProps } = props

  return (
    <FieldShell className={cn('rounded-field', className)}>
      <textarea
        {...textAreaProps}
        className={cn(getFieldControlClassName({ size }), 'resize-y', inputClassName)}
      />
    </FieldShell>
  )
}
