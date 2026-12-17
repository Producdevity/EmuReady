'use client'

import { Input, Select } from '@/components/ui'
import { PC_OS_OPTIONS } from '@/data/pc-os'
import { type PcOs } from '@orm'
import type { RefCallBack } from 'react-hook-form'

interface FieldBinding<TValue> {
  field: {
    name: string
    value: TValue
    onChange: (...event: unknown[]) => void
    onBlur: () => void
    ref: RefCallBack
  }
  fieldState: { error?: { message?: string } }
}

interface Props {
  idPrefix: string
  memorySize: FieldBinding<number>
  os: FieldBinding<PcOs>
  osVersion: FieldBinding<string>
}

const LABEL_CLASS = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'
const ERROR_CLASS = 'mt-1 text-sm text-red-600 dark:text-red-400'

export function PcSystemFields(props: Props) {
  const memoryError = props.memorySize.fieldState.error?.message
  const osError = props.os.fieldState.error?.message
  const osVersionError = props.osVersion.fieldState.error?.message

  return (
    <>
      <div>
        <label htmlFor={`${props.idPrefix}-memory`} className={LABEL_CLASS}>
          RAM (GB) *
        </label>
        <Input
          id={`${props.idPrefix}-memory`}
          type="number"
          min="1"
          max="256"
          placeholder="e.g., 16"
          className="w-full"
          {...props.memorySize.field}
          aria-invalid={memoryError ? true : undefined}
        />
        {memoryError && <p className={ERROR_CLASS}>{memoryError}</p>}
      </div>

      <div>
        <Select
          id={`${props.idPrefix}-os`}
          label="Operating System *"
          options={PC_OS_OPTIONS}
          value={props.os.field.value}
          onChange={props.os.field.onChange}
          onBlur={props.os.field.onBlur}
          aria-invalid={osError ? true : undefined}
        />
        {osError && <p className={ERROR_CLASS}>{osError}</p>}
      </div>

      <div>
        <label htmlFor={`${props.idPrefix}-os-version`} className={LABEL_CLASS}>
          OS Version *
        </label>
        <Input
          id={`${props.idPrefix}-os-version`}
          placeholder="e.g., Windows 11 Pro, Ubuntu 22.04, macOS Sonoma"
          className="w-full"
          {...props.osVersion.field}
          aria-invalid={osVersionError ? true : undefined}
        />
        {osVersionError && <p className={ERROR_CLASS}>{osVersionError}</p>}
      </div>
    </>
  )
}
