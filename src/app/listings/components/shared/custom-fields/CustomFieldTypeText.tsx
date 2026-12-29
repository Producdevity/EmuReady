import { Controller, type FieldValues } from 'react-hook-form'
import { Input } from '@/components/ui'
import { CustomFieldType } from '@orm'
import {
  CustomFieldLayout,
  type CustomFieldTypeProps,
  getCustomFieldControlProps,
} from './CustomFieldLayout'

export function CustomFieldTypeText<TFieldValues extends FieldValues>(
  props: CustomFieldTypeProps<TFieldValues>,
) {
  const isLink = props.fieldDef.type === CustomFieldType.URL

  return (
    <CustomFieldLayout
      fieldDef={props.fieldDef}
      fieldName={props.fieldName}
      errorMessage={props.errorMessage}
      isRow={props.isRow}
    >
      <Controller
        name={props.fieldName}
        control={props.control}
        rules={props.rules}
        render={({ field }) => (
          <Input
            {...getCustomFieldControlProps(props)}
            ref={field.ref}
            value={String(field.value ?? '')}
            onChange={field.onChange}
            onBlur={field.onBlur}
            type={isLink ? 'url' : 'text'}
            placeholder={props.fieldDef.placeholder ?? (isLink ? 'https://' : undefined)}
          />
        )}
      />
    </CustomFieldLayout>
  )
}
