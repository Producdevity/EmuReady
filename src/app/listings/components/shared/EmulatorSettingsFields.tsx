'use client'

import { type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { parseCustomFieldOptions } from '@/utils/custom-fields'
import { CustomFieldRenderer, type RenderedCustomField } from './CustomFieldRenderer'

interface Props<TFieldValues extends FieldValues> {
  fields: readonly (RenderedCustomField & { options?: unknown })[]
  control: Control<TFieldValues>
  answerName: (index: number) => FieldPath<TFieldValues>
  answerError: (index: number) => string | undefined
}

export function EmulatorSettingsFields<TFieldValues extends FieldValues>(
  props: Props<TFieldValues>,
) {
  if (props.fields.length === 0) return null

  return (
    <div>
      <h3 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">
        Emulator Settings
      </h3>
      <div className="space-y-4">
        {props.fields.map((field, index) => (
          <CustomFieldRenderer
            key={field.id}
            fieldDef={{ ...field, parsedOptions: parseCustomFieldOptions(field) }}
            fieldName={props.answerName(index)}
            control={props.control}
            errorMessage={props.answerError(index)}
          />
        ))}
      </div>
    </div>
  )
}
