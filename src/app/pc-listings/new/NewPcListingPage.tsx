'use client'

import { Suspense, useRef, useState } from 'react'
import { Controller, useController, useForm, useWatch } from 'react-hook-form'
import { ReportCreateForm } from '@/app/listings/components/shared/create/ReportCreateForm'
import { useReportCreate } from '@/app/listings/components/shared/create/useReportCreate'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { PcSystemFields } from '@/app/pc-listings/components/PcSystemFields'
import { Autocomplete, LoadingSpinner } from '@/components/ui'
import { useCpuOptions } from '@/features/hardware/cpu/client/hooks/useCpuOptions'
import { useGpuOptions } from '@/features/hardware/gpu/client/hooks/useGpuOptions'
import { HardwareRequestLink } from '@/features/hardware/requests/client/HardwareRequestLink'
import { api } from '@/lib/api'
import { type RouterInput } from '@/types/trpc'
import { PcOs } from '@orm'
import createDynamicPcListingSchema from './form-schemas/createDynamicPcListingSchema'
import { type PcPreset, PcPresetPicker } from './PcPresetPicker'

type PcListingFormValues = RouterInput['pcListings']['create']

const EMPTY_PC_LISTING_SCHEMA = createDynamicPcListingSchema([])
const DEFAULT_HARDWARE = {
  cpuId: '',
  gpuId: undefined,
  memorySize: 16,
  os: PcOs.WINDOWS,
  osVersion: '',
}

function AddPcListingPage() {
  const schemaRef = useRef(EMPTY_PC_LISTING_SCHEMA)
  const [selectedPreset, setSelectedPreset] = useState<PcPreset | null>(null)
  const createPcListing = api.pcListings.create.useMutation()
  const presetsQuery = api.pcListings.presets.get.useQuery({})
  const cpuOptions = useCpuOptions()
  const gpuOptions = useGpuOptions()

  const form = useForm<PcListingFormValues>({
    resolver: (values, context, options) =>
      reportFormResolver(schemaRef.current)(values, context, options),
    defaultValues: {
      ...DEFAULT_HARDWARE,
      gameId: '',
      emulatorId: '',
      performanceId: undefined,
      notes: '',
      customFieldValues: [],
    },
  })
  const game = useController({ control: form.control, name: 'gameId' })
  const emulator = useController({ control: form.control, name: 'emulatorId' })
  const notes = useController({ control: form.control, name: 'notes' })
  const memorySize = useController({ control: form.control, name: 'memorySize' })
  const os = useController({ control: form.control, name: 'os' })
  const osVersion = useController({ control: form.control, name: 'osVersion' })
  const emulatorId = useWatch({ control: form.control, name: 'emulatorId' })
  const answers = useWatch({ control: form.control, name: 'customFieldValues' })

  const report = useReportCreate({
    reportType: 'pc',
    emulatorId,
    answers,
    answersDirty: Boolean(form.formState.dirtyFields.customFieldValues),
    onFieldsChange: (fields) => {
      schemaRef.current = createDynamicPcListingSchema(fields)
    },
    form: {
      setTargetField: (name, value) =>
        form.setValue(name, value, { shouldValidate: form.formState.isSubmitted }),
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

  function applyHardware(preset: PcPreset | null) {
    setSelectedPreset(preset)
    const hardware = preset
      ? {
          cpuId: preset.cpuId,
          gpuId: preset.gpuId ?? undefined,
          memorySize: preset.memorySize,
          os: preset.os,
          osVersion: preset.osVersion,
        }
      : DEFAULT_HARDWARE
    form.setValue('cpuId', hardware.cpuId)
    form.setValue('gpuId', hardware.gpuId)
    form.setValue('memorySize', hardware.memorySize)
    form.setValue('os', hardware.os)
    form.setValue('osVersion', hardware.osVersion)
  }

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
      isSubmitting={form.formState.isSubmitting || createPcListing.isPending}
      onSubmit={form.handleSubmit(
        (data) =>
          report.submit(data, (humanVerificationToken) =>
            createPcListing.mutateAsync({ ...data, humanVerificationToken }),
          ),
        report.analytics.trackValidationError,
      )}
      hardwareShortcuts={
        <PcPresetPicker
          presets={presetsQuery.data ?? []}
          selected={selectedPreset}
          onSelect={applyHardware}
          onClear={() => applyHardware(null)}
        />
      }
      hardware={
        selectedPreset ? (
          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
            <p className="text-sm text-green-800 dark:text-green-200">
              <span className="font-medium">
                PC specs auto-filled from &ldquo;{selectedPreset.name}&rdquo;
              </span>
              <br />
              You can now select your game, emulator, and performance rating below.
            </p>
          </div>
        ) : (
          <div className="space-y-6 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">PC Specifications</h3>

            <Controller
              control={form.control}
              name="cpuId"
              render={({ field, fieldState }) => (
                <div>
                  <Autocomplete
                    id="pc-cpu"
                    label="CPU *"
                    value={field.value}
                    onChange={(value) => field.onChange(value ?? '')}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    options={cpuOptions}
                    placeholder="Select a CPU..."
                    searchPlaceholder="Search CPUs..."
                    aria-required
                    aria-invalid={fieldState.error ? true : undefined}
                    aria-describedby={fieldState.error ? 'pc-cpu-error' : undefined}
                  />
                  <HardwareRequestLink hardwareType="CPU" />
                  {fieldState.error && (
                    <p id="pc-cpu-error" className="mt-1 text-sm text-red-600">
                      {fieldState.error.message}
                    </p>
                  )}
                </div>
              )}
            />

            <Controller
              control={form.control}
              name="gpuId"
              render={({ field, fieldState }) => (
                <div>
                  <Autocomplete
                    id="pc-gpu"
                    label="GPU (Optional - leave blank for integrated graphics)"
                    value={field.value}
                    onChange={(value) => field.onChange(value ?? undefined)}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    options={gpuOptions}
                    placeholder="Select a GPU..."
                    searchPlaceholder="Search GPUs..."
                    aria-invalid={fieldState.error ? true : undefined}
                    aria-describedby={fieldState.error ? 'pc-gpu-error' : undefined}
                  />
                  <HardwareRequestLink hardwareType="GPU" />
                  {fieldState.error && (
                    <p id="pc-gpu-error" className="mt-1 text-sm text-red-600">
                      {fieldState.error.message}
                    </p>
                  )}
                </div>
              )}
            />

            <PcSystemFields idPrefix="pc" memorySize={memorySize} os={os} osVersion={osVersion} />
          </div>
        )
      }
    />
  )
}

function NewPcListingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-96">
          <LoadingSpinner />
        </div>
      }
    >
      <AddPcListingPage />
    </Suspense>
  )
}

export default NewPcListingPage
