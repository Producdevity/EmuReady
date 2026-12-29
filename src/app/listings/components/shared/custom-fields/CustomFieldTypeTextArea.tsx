import { Controller, type FieldValues } from 'react-hook-form'
import { TextArea } from '@/components/ui'
import {
  CustomFieldLayout,
  type CustomFieldTypeProps,
  getCustomFieldControlProps,
} from './CustomFieldLayout'

export function CustomFieldTypeTextArea<TFieldValues extends FieldValues>(
  props: CustomFieldTypeProps<TFieldValues>,
) {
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
          <TextArea
            {...getCustomFieldControlProps(props)}
            ref={field.ref}
            rows={3}
            value={String(field.value ?? '')}
            onChange={field.onChange}
            onBlur={field.onBlur}
            placeholder={props.fieldDef.placeholder ?? undefined}
          />
        )}
      />
    </CustomFieldLayout>
  )
}
