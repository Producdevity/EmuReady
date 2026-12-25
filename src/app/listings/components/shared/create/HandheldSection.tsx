'use client'

import { useEffect, useEffectEvent } from 'react'
import { useController, useFormContext } from 'react-hook-form'
import { DeviceField } from '@/app/listings/components/shared/fields/DeviceField'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { type ReportFormValues } from '@/features/reports/create/shared/report-create-form.schemas'
import { useLastUsedDevice } from '@/hooks/useLastUsedDevice'
import { api } from '@/lib/api'

interface Props {
  device: DeviceChoice | null
  onChange: (device: DeviceChoice | null) => void
}

/** Starts with the device of the last report, or with the only device of the reporter. */
export function HandheldSection(props: Props) {
  const form = useFormContext<ReportFormValues>()
  const binding = useController({ control: form.control, name: 'deviceId' })
  const { lastUsedDevice, setLastUsedDevice } = useLastUsedDevice()
  const myDevices = api.userPreferences.get.useQuery().data?.devicePreferences ?? []
  const suggestion = lastUsedDevice ?? (myDevices.length === 1 ? myDevices[0].device : null)

  function choose(device: DeviceChoice | null) {
    props.onChange(device)
    form.setValue('deviceId', device?.id ?? '', { shouldValidate: form.formState.isSubmitted })
  }

  const fillIn = useEffectEvent(() => {
    if (suggestion && !props.device) choose(suggestion)
  })
  useEffect(() => {
    fillIn()
  }, [suggestion?.id])

  return (
    <DeviceField
      binding={binding}
      device={props.device}
      origin={
        myDevices.some((mine) => mine.deviceId === props.device?.id) ? 'My device.' : undefined
      }
      onChange={(device) => {
        choose(device)
        setLastUsedDevice(device)
      }}
    />
  )
}
