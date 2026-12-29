'use client'

import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { Field, getFieldControlProps, Select, type SelectChoice } from '@/components/ui'
import { ApprovalStatus } from '@orm'

const STATUS_OPTIONS: SelectChoice<ApprovalStatus>[] = [
  { value: ApprovalStatus.PENDING, label: 'Pending' },
  { value: ApprovalStatus.APPROVED, label: 'Approved' },
  { value: ApprovalStatus.REJECTED, label: 'Rejected' },
]

interface Props {
  binding: FieldBinding<ApprovalStatus>
}

export function AdminStatusField(props: Props) {
  const { field, fieldState } = props.binding
  const control = { id: field.name, error: fieldState.error?.message, isRequired: true }

  return (
    <Field {...control} label="Status">
      <Select
        {...getFieldControlProps(control)}
        label="Status"
        hideLabel
        options={STATUS_OPTIONS}
        value={field.value}
        onChange={field.onChange}
        onBlur={field.onBlur}
      />
    </Field>
  )
}
