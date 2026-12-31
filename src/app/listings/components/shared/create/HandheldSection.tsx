'use client'

import { useEffect, useEffectEvent } from 'react'
import { useController, useFormContext } from 'react-hook-form'
import { DeviceField } from '@/app/listings/components/shared/fields/DeviceField'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { type ReportFormValues } from '@/features/reports/create/shared/report-create-form.schemas'
import { api } from '@/lib/api'

interface Props {
  device: DeviceChoice | null
  canFillIn: boolean
  onChange: (device: DeviceChoice | null) => void
}

export function HandheldSection(props: Props) {
  const form = useFormContext<ReportFormValues>()
  const binding = useController({ control: form.control, name: 'deviceId' })
  const myDevices = api.userPreferences.get.useQuery().data?.devicePreferences ?? []
  const onlyDevice = myDevices.length === 1 ? myDevices[0].device : null

  const fillIn = useEffectEvent(() => {
    if (props.canFillIn && onlyDevice && !props.device) props.onChange(onlyDevice)
  })
  useEffect(() => {
    fillIn()
  }, [onlyDevice?.id])

  return (
    <DeviceField
      binding={binding}
      device={props.device}
      origin={
        myDevices.some((mine) => mine.deviceId === props.device?.id) ? 'Your device.' : undefined
      }
      onChange={props.onChange}
    />
  )
}
