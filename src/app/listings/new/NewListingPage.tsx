'use client'

import { useState } from 'react'
import { Controller } from 'react-hook-form'
import { ReportCreateForm } from '@/app/listings/components/shared/create/ReportCreateForm'
import { useReportCreateForm } from '@/app/listings/components/shared/create/useReportCreateForm'
import { DeviceSelector } from '@/app/listings/components/shared/selectors/DeviceSelector'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { handheldReportFormSchema } from '@/features/reports/create/shared/report-create-form.schemas'
import { api } from '@/lib/api'

function NewListingPage() {
  const [device, setDevice] = useState<DeviceChoice | null>(null)
  const createListing = api.listings.create.useMutation()
  const { form, fields } = useReportCreateForm({
    reportType: 'handheld',
    schema: handheldReportFormSchema,
    create: createListing.mutateAsync,
  })

  return (
    <ReportCreateForm
      {...fields}
      hardware={
        <Controller
          name="deviceId"
          control={form.control}
          render={({ field, fieldState }) => (
            <DeviceSelector
              device={device}
              onChange={(nextDevice) => {
                setDevice(nextDevice)
                form.setValue('deviceId', nextDevice?.id ?? '', {
                  shouldValidate: form.formState.isSubmitted,
                })
              }}
              errorMessage={fieldState.error?.message}
              ref={field.ref}
            />
          )}
        />
      }
    />
  )
}

export default NewListingPage
