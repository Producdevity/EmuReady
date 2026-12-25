'use client'

import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { Field, getFieldControlProps, Input, Select } from '@/components/ui'
import { PC_OS_OPTIONS } from '@/data/pc-os'
import { type PcOs } from '@orm'

interface Props {
  memorySize: FieldBinding<number>
  os: FieldBinding<PcOs>
  osVersion: FieldBinding<string>
}

export function PcSystemFields(props: Props) {
  const memorySize = getField(props.memorySize)
  const os = getField(props.os)
  const osVersion = getField(props.osVersion)

  return (
    <>
      <Field {...memorySize} label="Memory in GB">
        <Input
          {...getFieldControlProps(memorySize)}
          {...props.memorySize.field}
          type="number"
          min={1}
          max={256}
          placeholder="1 to 256"
        />
      </Field>
      <Field {...os} label="Operating system">
        <Select
          {...getFieldControlProps(os)}
          ref={props.os.field.ref}
          label="Operating system"
          hideLabel
          options={PC_OS_OPTIONS}
          value={props.os.field.value}
          onChange={props.os.field.onChange}
          onBlur={props.os.field.onBlur}
        />
      </Field>
      <Field {...osVersion} label="Version of the operating system">
        <Input
          {...getFieldControlProps(osVersion)}
          {...props.osVersion.field}
          placeholder="For example 11 25H2"
        />
      </Field>
    </>
  )
}

function getField<TValue>(binding: FieldBinding<TValue>) {
  return {
    id: binding.field.name,
    error: binding.fieldState.error?.message,
    isRequired: true,
  }
}
