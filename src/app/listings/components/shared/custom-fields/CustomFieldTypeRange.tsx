import { Controller, type FieldValues } from 'react-hook-form'
import { RANGE_FALLBACK } from '@/features/emulators/shared/custom-field-attributes.schemas'
import { parseRangeAnswer } from '@/utils/custom-fields'
import {
  CustomFieldLayout,
  type CustomFieldTypeProps,
  getCustomFieldControlProps,
} from './CustomFieldLayout'
import { RangeInput } from './RangeInput'

export function CustomFieldTypeRange<TFieldValues extends FieldValues>(
  props: CustomFieldTypeProps<TFieldValues>,
) {
  const min = props.fieldDef.rangeMin ?? RANGE_FALLBACK.min
  const max = props.fieldDef.rangeMax ?? RANGE_FALLBACK.max
  const unit = props.fieldDef.rangeUnit ?? ''
  const hint = `${min}${unit} to ${max}${unit}`

  return (
    <CustomFieldLayout
      fieldDef={props.fieldDef}
      fieldName={props.fieldName}
      errorMessage={props.errorMessage}
      isRow={props.isRow}
      hint={hint}
    >
      <Controller
        name={props.fieldName}
        control={props.control}
        rules={props.rules}
        render={({ field }) => (
          <RangeInput
            {...getCustomFieldControlProps({ ...props, hint })}
            ref={field.ref}
            label={props.fieldDef.label}
            value={parseRangeAnswer(field.value)}
            onChange={field.onChange}
            onBlur={field.onBlur}
            min={min}
            max={max}
            decimals={props.fieldDef.rangeDecimals ?? 0}
          />
        )}
      />
    </CustomFieldLayout>
  )
}
