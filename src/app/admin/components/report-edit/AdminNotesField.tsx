import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { TextArea } from '@/components/ui'
import { ERROR_CLASS } from './errorClass'

interface Props {
  binding: FieldBinding<string | null | undefined>
}

export function AdminNotesField(props: Props) {
  const error = props.binding.fieldState.error?.message
  return (
    <div>
      <label
        htmlFor="notes"
        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
      >
        Notes
      </label>
      <TextArea
        id="notes"
        {...props.binding.field}
        value={props.binding.field.value ?? ''}
        rows={4}
        placeholder="Additional notes about this report..."
        aria-invalid={error ? true : undefined}
      />
      {error && <p className={ERROR_CLASS}>{error}</p>}
    </div>
  )
}
