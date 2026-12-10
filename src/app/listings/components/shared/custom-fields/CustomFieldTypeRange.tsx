import { Controller, type FieldPath, type FieldPathValue, type FieldValues } from 'react-hook-form'
import {
  CustomFieldLayout,
  type CustomFieldTypeProps,
  getCustomFieldControlProps,
} from './CustomFieldLayout'
import { RangeInput } from './RangeInput'

export function CustomFieldTypeRange<TFieldValues extends FieldValues>(
  props: CustomFieldTypeProps<TFieldValues>,
) {
  const min = props.fieldDef.rangeMin ?? 0

  return (
    <CustomFieldLayout
      fieldDef={props.fieldDef}
      fieldName={props.fieldName}
      errorMessage={props.errorMessage}
    >
      <Controller
        name={props.fieldName}
        control={props.control}
        defaultValue={min as FieldPathValue<TFieldValues, FieldPath<TFieldValues>>}
        rules={props.rules}
        render={({ field }) => (
          <RangeInput
            {...getCustomFieldControlProps(props)}
            ref={field.ref}
            label={props.fieldDef.label}
            value={parseRangeValue(field.value) ?? min}
            onChange={field.onChange}
            onBlur={field.onBlur}
            min={min}
            max={props.fieldDef.rangeMax ?? 100}
            decimals={props.fieldDef.rangeDecimals ?? 0}
            unit={props.fieldDef.rangeUnit ?? ''}
          />
        )}
      />
    </CustomFieldLayout>
  )
}

/** Older reports can hold the value as text with its unit, such as "85%". */
function parseRangeValue(value: unknown) {
  const parsed = parseFloat(String(value))
  return Number.isNaN(parsed) ? null : parsed
}
