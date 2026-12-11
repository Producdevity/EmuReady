import { Controller, type FieldValues } from 'react-hook-form'
import { SegmentedControl, type SegmentedControlOption } from '@/components/ui'
import {
  CustomFieldLayout,
  type CustomFieldTypeProps,
  getCustomFieldControlProps,
  getCustomFieldLabel,
} from './CustomFieldLayout'

type Choice = 'unset' | 'off' | 'on'

const offAndOn: SegmentedControlOption<Choice>[] = [
  { value: 'off', label: 'Off' },
  { value: 'on', label: 'On' },
]
const unsetOffAndOn: SegmentedControlOption<Choice>[] = [
  { value: 'unset', label: 'Not set' },
  ...offAndOn,
]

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
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span
          aria-hidden="true"
          className="flex min-w-0 items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-200"
        >
          {props.icon}
          <span>{getCustomFieldLabel(props.fieldDef)}</span>
        </span>
        <Controller
          name={props.fieldName}
          control={props.control}
          rules={props.rules}
          render={({ field }) => (
            <SegmentedControl
              {...getCustomFieldControlProps(props)}
              ref={field.ref}
              label={props.fieldDef.label}
              size="sm"
              options={props.fieldDef.isRequired ? offAndOn : unsetOffAndOn}
              value={toChoice(field.value)}
              onChange={(choice) => field.onChange(choice === 'unset' ? null : choice === 'on')}
              onBlur={field.onBlur}
            />
          )}
        />
      </div>
    </CustomFieldLayout>
  )
}

function toChoice(value: unknown): Choice {
  if (typeof value !== 'boolean') return 'unset'
  return value ? 'on' : 'off'
}
