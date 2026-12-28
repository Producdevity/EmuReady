import { type ReactNode } from 'react'
import {
  Controller,
  type Control,
  type ControllerProps,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form'
import { Autocomplete } from '@/components/ui'
import { useDriverVersionOptions } from '@/features/custom-fields/driver/client/hooks/useDriverVersionOptions'
import {
  getDriverLabel,
  isListedDriverValue,
} from '@/features/custom-fields/driver/shared/driver-version'
import { type CustomFieldDefinition } from '@orm'

interface Props<TFieldValues extends FieldValues> {
  fieldDef: Pick<CustomFieldDefinition, 'label' | 'isRequired'> &
    Partial<Pick<CustomFieldDefinition, 'placeholder'>>
  fieldName: FieldPath<TFieldValues>
  rules: NonNullable<ControllerProps<TFieldValues, FieldPath<TFieldValues>>['rules']>
  control: Control<TFieldValues, unknown, unknown>
  errorMessage?: string
  icon: ReactNode
}

export default function DriverVersionField<TFieldValues extends FieldValues>(
  props: Props<TFieldValues>,
) {
  const options = useDriverVersionOptions()
  const errorId = props.errorMessage ? `${props.fieldName}-error` : undefined

  return (
    <div className="mb-4">
      <Controller
        name={props.fieldName}
        control={props.control}
        rules={props.rules}
        render={({ field }) => {
          const value = typeof field.value === 'string' ? field.value : ''
          return (
            <Autocomplete
              allowText
              id={props.fieldName}
              label={`${props.fieldDef.label}${props.fieldDef.isRequired ? ' *' : ''}`}
              value={value}
              onChange={(driver) => field.onChange(driver ?? '')}
              options={options}
              selectedOption={
                isListedDriverValue(value) ? { id: value, name: getDriverLabel(value) } : null
              }
              onBlur={field.onBlur}
              ref={field.ref}
              leftIcon={props.icon}
              placeholder={
                props.fieldDef.placeholder || `Select or type ${props.fieldDef.label.toLowerCase()}`
              }
              searchPlaceholder="Search or type a driver..."
              aria-required={props.fieldDef.isRequired}
              aria-invalid={errorId ? true : undefined}
              aria-describedby={errorId}
            />
          )
        }}
      />
      {props.errorMessage && (
        <p id={errorId} className="mt-1 text-xs text-red-500">
          {props.errorMessage}
        </p>
      )}
    </div>
  )
}
