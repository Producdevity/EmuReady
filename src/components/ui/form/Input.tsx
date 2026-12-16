import { type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { FieldShell, type FieldSize, getFieldControlClassName } from './FieldShell'

interface Props extends Omit<ComponentProps<'input'>, 'size' | 'children'> {
  size?: FieldSize
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  inputClassName?: string
}

/** `className` styles the field's border box, `inputClassName` the text inside it. */
export function Input(props: Props) {
  const { size, leftIcon, rightIcon, className, inputClassName, ...inputProps } = props

  return (
    <FieldShell leftIcon={leftIcon} rightIcon={rightIcon} className={className}>
      <input
        type="text"
        {...inputProps}
        className={cn(
          getFieldControlClassName({
            size,
            hasLeftIcon: Boolean(leftIcon),
            hasRightIcon: Boolean(rightIcon),
          }),
          inputClassName,
        )}
      />
    </FieldShell>
  )
}
