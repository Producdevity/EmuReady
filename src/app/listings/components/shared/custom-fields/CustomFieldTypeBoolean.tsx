import { Controller, type FieldValues } from 'react-hook-form'
import { SegmentedControl, type SegmentedControlOption } from '@/components/ui'
import {
  CustomFieldLayout,
  type CustomFieldTypeProps,
  getCustomFieldControlProps,
} from './CustomFieldLayout'

type Choice = 'on' | 'off' | 'unset'

const onAndOff: SegmentedControlOption<Choice>[] = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
]
const onOffAndUnset: SegmentedControlOption<Choice>[] = [
  ...onAndOff,
  { value: 'unset', label: 'Not set' },
]

export function CustomFieldTypeBoolean<TFieldValues extends FieldValues>(
  props: CustomFieldTypeProps<TFieldValues>,
) {
  return (
    <CustomFieldLayout
      isGroup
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
          <SegmentedControl
            {...getCustomFieldControlProps(props)}
            ref={field.ref}
            label={props.fieldDef.label}
            options={props.fieldDef.isRequired ? onAndOff : onOffAndUnset}
            value={toChoice(field.value)}
            onChange={(choice) => field.onChange(choice === 'unset' ? null : choice === 'on')}
            onBlur={field.onBlur}
            className="grid w-full"
          />
        )}
      />
    </CustomFieldLayout>
  )
}

function toChoice(value: unknown): Choice {
  if (typeof value !== 'boolean') return 'unset'
  return value ? 'on' : 'off'
}
