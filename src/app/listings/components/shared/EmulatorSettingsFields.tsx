'use client'

import { type Control, type FieldErrors, type FieldValues } from 'react-hook-form'
import { renderCustomField } from './utils/customFieldHelpers'

interface Props<TFieldValues extends FieldValues> {
  fields: readonly Parameters<typeof renderCustomField>[0]['fieldDef'][]
  control: Control<TFieldValues>
  errors: FieldErrors<TFieldValues>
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
        {props.fields.map((fieldDef, index) =>
          renderCustomField({ fieldDef, index, control: props.control, formErrors: props.errors }),
        )}
      </div>
    </div>
  )
}
