import { type FieldValues, type Control, type FieldPath } from 'react-hook-form'
import { CustomFieldRenderer } from '@/app/listings/components/shared'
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
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
        Custom Fields for Selected Emulator
      </h3>
      <div className="space-y-4">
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
