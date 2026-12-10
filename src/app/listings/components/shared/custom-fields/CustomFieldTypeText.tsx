import { Controller, type FieldPathValue, type FieldPath, type FieldValues } from 'react-hook-form'
import { Input } from '@/components/ui'
import {
  CustomFieldLayout,
  type CustomFieldTypeProps,
  getCustomFieldControlProps,
} from './CustomFieldLayout'

export function CustomFieldTypeText<TFieldValues extends FieldValues>(
  props: CustomFieldTypeProps<TFieldValues>,
) {
  return (
    <CustomFieldLayout
      fieldDef={props.fieldDef}
      fieldName={props.fieldName}
      errorMessage={props.errorMessage}
    >
      <Controller
        name={props.fieldName}
        control={props.control}
        defaultValue={'' as FieldPathValue<TFieldValues, FieldPath<TFieldValues>>}
        rules={props.rules}
        render={({ field }) => (
          <Input
            {...getCustomFieldControlProps(props)}
            ref={field.ref}
            leftIcon={props.icon}
            value={String(field.value ?? '')}
            onChange={field.onChange}
            onBlur={field.onBlur}
            placeholder={
              props.fieldDef.placeholder || `Enter ${props.fieldDef.label.toLowerCase()}`
            }
          />
        )}
      />
    </CustomFieldLayout>
  )
}
