import { type ComponentProps, type ReactNode, useId } from 'react'
import { Field, getFieldControlProps } from './Field'

interface Props extends Omit<ComponentProps<typeof Field>, 'id' | 'isGroup' | 'children'> {
  isRequired?: boolean
  children: (control: ReturnType<typeof getFieldControlProps>) => ReactNode
}

/** A `Field` that finds the id for its control itself. */
export function FormField(props: Props) {
  const { isRequired, children, ...field } = props
  const id = useId()

  return (
    <Field {...field} id={id}>
      {children(getFieldControlProps({ id, isRequired, error: field.error, hint: field.hint }))}
    </Field>
  )
}
