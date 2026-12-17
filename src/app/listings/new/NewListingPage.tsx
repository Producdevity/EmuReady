'use client'

import { Suspense, useRef, useState } from 'react'
import { Controller, useController, useForm, useWatch } from 'react-hook-form'
import { ReportCreateForm } from '@/app/listings/components/shared/create/ReportCreateForm'
import { useReportCreate } from '@/app/listings/components/shared/create/useReportCreate'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { DeviceSelector } from '@/app/listings/components/shared/selectors/DeviceSelector'
import { LoadingSpinner } from '@/components/ui'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { api } from '@/lib/api'
import createDynamicListingSchema from './form-schemas/createDynamicListingSchema'
import listingFormSchema from './form-schemas/listingFormSchema'
import type { z } from 'zod'

type ListingFormValues = z.input<typeof listingFormSchema>

function AddListingPage() {
  const [device, setDevice] = useState<DeviceChoice | null>(null)
  const schemaRef = useRef<ReturnType<typeof createDynamicListingSchema>>(listingFormSchema)
  const createListing = api.listings.create.useMutation()

  const form = useForm<ListingFormValues>({
    resolver: (values, context, options) =>
      reportFormResolver(schemaRef.current)(values, context, options),
    defaultValues: {
      gameId: '',
      deviceId: '',
      emulatorId: '',
      performanceId: undefined,
      notes: '',
      customFieldValues: [],
    },
  })
  const game = useController({ control: form.control, name: 'gameId' })
  const emulator = useController({ control: form.control, name: 'emulatorId' })
  const notes = useController({ control: form.control, name: 'notes' })
  const emulatorId = useWatch({ control: form.control, name: 'emulatorId' })
  const answers = useWatch({ control: form.control, name: 'customFieldValues' })

  function setTargetField(name: 'gameId' | 'deviceId' | 'emulatorId', value: string) {
    form.setValue(name, value, { shouldValidate: form.formState.isSubmitted })
  }

  const report = useReportCreate({
    reportType: 'handheld',
    emulatorId,
    answers,
    answersDirty: Boolean(form.formState.dirtyFields.customFieldValues),
    onFieldsChange: (fields) => {
      schemaRef.current = createDynamicListingSchema(fields)
    },
    form: {
      setTargetField,
      getAnswers: () => form.getValues('customFieldValues') ?? [],
      setAnswers: (values, byReporter) =>
        form.setValue(
          'customFieldValues',
          values,
          byReporter ? { shouldDirty: true, shouldValidate: true } : undefined,
        ),
      clearAnswers: () => {
        // Leftover registrations would leave gaps in the answers of an emulator with more settings.
        form.unregister('customFieldValues')
        form.setValue('customFieldValues', [])
      },
      keepCurrentValues: () => form.reset(form.getValues()),
      areAnswersDirty: () => form.getFieldState('customFieldValues').isDirty,
    },
  })

  return (
    <ReportCreateForm
      report={report}
      control={form.control}
      errors={form.formState.errors}
      game={game}
      emulator={emulator}
      notes={notes}
      performanceName="performanceId"
      performanceError={form.formState.errors.performanceId?.message}
      answerName={(index) => `customFieldValues.${index}.value` as const}
      answerError={(index) => form.formState.errors.customFieldValues?.[index]?.value?.message}
      isSubmitting={form.formState.isSubmitting || createListing.isPending}
      onSubmit={form.handleSubmit(
        (data) =>
          report.submit(data, (humanVerificationToken) =>
            createListing.mutateAsync({
              ...data,
              customFieldValues: data.customFieldValues?.map((answer) => ({
                customFieldDefinitionId: answer.customFieldDefinitionId,
                value: answer.value ?? null,
              })),
              humanVerificationToken,
            }),
          ),
        report.analytics.trackValidationError,
      )}
      hardware={
        <Controller
          name="deviceId"
          control={form.control}
          render={({ field, fieldState }) => (
            <DeviceSelector
              device={device}
              onChange={(nextDevice) => {
                setDevice(nextDevice)
                setTargetField('deviceId', nextDevice?.id ?? '')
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

function NewListingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-96">
          <LoadingSpinner />
        </div>
      }
    >
      <AddListingPage />
    </Suspense>
  )
}

export default NewListingPage
