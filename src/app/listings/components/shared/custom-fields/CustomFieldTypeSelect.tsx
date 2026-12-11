import { Controller, type FieldValues } from 'react-hook-form'
import { Select } from '@/components/ui'
import {
  CustomFieldLayout,
  type CustomFieldTypeProps,
  getCustomFieldControlProps,
} from './CustomFieldLayout'

const notSet = { value: '', label: 'Not set' }

export function CustomFieldTypeSelect<TFieldValues extends FieldValues>(
  props: CustomFieldTypeProps<TFieldValues>,
) {
  const choices = props.fieldDef.parsedOptions ?? []

  return (
    <CustomFieldLayout
      fieldDef={props.fieldDef}
      fieldName={props.fieldName}
      errorMessage={props.errorMessage}
    >
      <Controller
        name={props.fieldName}
        control={props.control}
        rules={props.rules}
        render={({ field }) => (
          <Select
            {...getCustomFieldControlProps(props)}
            ref={field.ref}
            label={props.fieldDef.label}
            hideLabel
            leftIcon={props.icon}
            options={props.fieldDef.isRequired ? choices : [notSet, ...choices]}
            placeholder={props.fieldDef.isRequired ? 'Choose an option' : undefined}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
          />
        )}
      />
    </CustomFieldLayout>
  )
}
