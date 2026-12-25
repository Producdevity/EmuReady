'use client'

import { Smartphone } from 'lucide-react'
import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { Autocomplete, Field, getFieldControlProps } from '@/components/ui'
import {
  type DeviceChoice,
  toDeviceOption,
  useDeviceOptions,
} from '@/features/hardware/device/client/hooks/useDeviceOptions'

interface Props {
  binding: FieldBinding<string>
  device: DeviceChoice | null
  /** Says where a device comes from that was filled in for the reporter. */
  origin?: string
  onChange: (device: DeviceChoice | null) => void
}

export function DeviceField(props: Props) {
  const { binding } = props
  const options = useDeviceOptions()
  const selected = props.device && toDeviceOption(props.device)
  const field = {
    id: binding.field.name,
    error: binding.fieldState.error?.message,
    hint: [props.origin, selected?.description].filter(Boolean).join(' '),
  }

  return (
    <Field {...field} label="Device">
      <Autocomplete
        {...getFieldControlProps({ ...field, isRequired: true })}
        aria-label="Device"
        ref={binding.field.ref}
        value={binding.field.value}
        selectedOption={selected}
        onChange={(_, option) => props.onChange(option?.device ?? null)}
        options={options}
        leftIcon={<Smartphone aria-hidden className="mx-1.5 size-5" />}
        placeholder="Choose a device"
        searchPlaceholder="Search devices"
      />
    </Field>
  )
}
