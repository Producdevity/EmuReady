import { Search } from 'lucide-react'
import {
  Controller,
  type Control,
  type ControllerProps,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form'
import { Autocomplete, Field, getFieldControlProps } from '@/components/ui'
import { useDriverVersionOptions } from '@/features/custom-fields/driver/client/hooks/useDriverVersionOptions'
import {
  getDriverLabel,
  isListedDriverValue,
} from '@/features/custom-fields/driver/shared/driver-version'
import { needsAnswer } from '@/utils/custom-fields'
import { type CustomFieldDefinition } from '@orm'

interface Props<TFieldValues extends FieldValues> {
  fieldDef: Pick<CustomFieldDefinition, 'label' | 'isRequired'> &
    Partial<Pick<CustomFieldDefinition, 'placeholder'>> & { defaultValue?: unknown }
  fieldName: FieldPath<TFieldValues>
  rules: NonNullable<ControllerProps<TFieldValues, FieldPath<TFieldValues>>['rules']>
  control: Control<TFieldValues, unknown, unknown>
  errorMessage?: string
}

export default function DriverVersionField<TFieldValues extends FieldValues>(
  props: Props<TFieldValues>,
) {
  const options = useDriverVersionOptions()
  const { label, isRequired } = props.fieldDef
  const control = { id: props.fieldName, error: props.errorMessage, isRequired }

  return (
    <Field {...control} label={label} note={needsAnswer(props.fieldDef) ? 'required' : undefined}>
      <Controller
        name={props.fieldName}
        control={props.control}
        rules={props.rules}
        render={({ field }) => {
          const value = typeof field.value === 'string' ? field.value : ''
          return (
            <Autocomplete
              {...getFieldControlProps(control)}
              allowText
              aria-label={label}
              value={value}
              onChange={(driver) => field.onChange(driver ?? '')}
              options={options}
              selectedOption={
                isListedDriverValue(value) ? { id: value, name: getDriverLabel(value) } : null
              }
              onBlur={field.onBlur}
              ref={field.ref}
              leftIcon={<Search aria-hidden className="size-5" />}
              placeholder={props.fieldDef.placeholder || 'Search drivers or type a name'}
              searchPlaceholder="Search or type a driver..."
            />
          )
        }}
      />
    </Field>
  )
}
