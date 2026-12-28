'use client'

import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { type SelectChoice, Select } from '@/components/ui'
import { ApprovalStatus } from '@orm'
import { ERROR_CLASS } from './errorClass'

const STATUS_OPTIONS: SelectChoice<ApprovalStatus>[] = [
  { value: ApprovalStatus.PENDING, label: 'Pending' },
  { value: ApprovalStatus.APPROVED, label: 'Approved' },
  { value: ApprovalStatus.REJECTED, label: 'Rejected' },
]

interface Props {
  binding: FieldBinding<ApprovalStatus>
}

export function AdminStatusField(props: Props) {
  const error = props.binding.fieldState.error?.message
  return (
    <div>
      <Select
        label="Status"
        options={STATUS_OPTIONS}
        value={props.binding.field.value}
        onChange={props.binding.field.onChange}
        onBlur={props.binding.field.onBlur}
        aria-invalid={error ? true : undefined}
      />
      {error && <p className={ERROR_CLASS}>{error}</p>}
    </div>
  )
}
