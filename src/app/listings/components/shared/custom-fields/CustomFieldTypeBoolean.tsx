import { Controller, type FieldValues } from 'react-hook-form'
import { Checkbox } from '@/components/ui'
import {
  CustomFieldLayout,
  type CustomFieldTypeProps,
  getCustomFieldControlProps,
  getCustomFieldLabel,
} from './CustomFieldLayout'

export function CustomFieldTypeBoolean<TFieldValues extends FieldValues>(
  props: CustomFieldTypeProps<TFieldValues>,
) {
  return (
    <CustomFieldLayout
      hideLabel
      fieldDef={props.fieldDef}
      fieldName={props.fieldName}
      errorMessage={props.errorMessage}
    >
      <Controller
        name={props.fieldName}
        control={props.control}
        render={({ field }) => (
          <Checkbox
            {...getCustomFieldControlProps(props)}
            ref={field.ref}
            className="font-medium"
            label={
              <>
                {props.icon}
                {getCustomFieldLabel(props.fieldDef)}
              </>
            }
            checked={Boolean(field.value)}
            onChange={(event) => field.onChange(event.target.checked)}
            onBlur={field.onBlur}
          />
        )}
      />
    </CustomFieldLayout>
  )
}
