import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { Field, getFieldControlProps, TextArea } from '@/components/ui'

interface Props {
  binding: FieldBinding<string | null | undefined>
}

export function AdminNotesField(props: Props) {
  const { field, fieldState } = props.binding
  const control = { id: field.name, error: fieldState.error?.message }

  return (
    <Field {...control} label="Note">
      <TextArea {...getFieldControlProps(control)} {...field} value={field.value ?? ''} rows={6} />
    </Field>
  )
}
