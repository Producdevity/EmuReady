import { type FieldValues, type Control, type FieldPath } from 'react-hook-form'
import { CustomFieldRenderer } from '@/app/listings/components/shared/CustomFieldRenderer'
import { type useEmulatorCustomFields } from '@/app/listings/hooks/useEmulatorCustomFields'
import { hasAnswerPerField } from '@/utils/custom-fields'

interface Props<TFieldValues extends FieldValues> {
  fields: ReturnType<typeof useEmulatorCustomFields>['fields']
  answers: Parameters<typeof hasAnswerPerField>[1]
  control: Control<TFieldValues>
  answerName: (index: number) => FieldPath<TFieldValues>
  answerError: (index: number) => string | undefined
}

export function AdminCustomFieldsSection<TFieldValues extends FieldValues>(
  props: Props<TFieldValues>,
) {
  if (props.fields.length === 0 || !hasAnswerPerField(props.fields, props.answers)) return null
  return (
    <div>
      <h3 className="mb-4 text-section">Emulator settings</h3>
      <div className="grid gap-5 sm:grid-cols-2">
        {props.fields.map((field, index) => (
          <CustomFieldRenderer
            key={field.id}
            fieldDef={field}
            fieldName={props.answerName(index)}
            control={props.control}
            errorMessage={props.answerError(index)}
          />
        ))}
      </div>
    </div>
  )
}
