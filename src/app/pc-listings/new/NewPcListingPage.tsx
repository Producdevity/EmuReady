'use client'

import { useState } from 'react'
import { Controller, useController } from 'react-hook-form'
import { ReportCreateForm } from '@/app/listings/components/shared/create/ReportCreateForm'
import {
  DEFAULT_PC_HARDWARE,
  useReportCreateForm,
} from '@/app/listings/components/shared/create/useReportCreateForm'
import { PcSystemFields } from '@/app/pc-listings/components/PcSystemFields'
import { Autocomplete } from '@/components/ui'
import { useCpuOptions } from '@/features/hardware/cpu/client/hooks/useCpuOptions'
import { useGpuOptions } from '@/features/hardware/gpu/client/hooks/useGpuOptions'
import { HardwareRequestLink } from '@/features/hardware/requests/client/HardwareRequestLink'
import { pcReportFormSchema } from '@/features/reports/create/shared/report-create-form.schemas'
import { api } from '@/lib/api'
import { type PcPreset, PcPresetPicker } from './PcPresetPicker'

function NewPcListingPage() {
  const [selectedPreset, setSelectedPreset] = useState<PcPreset | null>(null)
  const createPcListing = api.pcListings.create.useMutation()
  const presetsQuery = api.pcListings.presets.get.useQuery({})
  const cpuOptions = useCpuOptions()
  const gpuOptions = useGpuOptions()

  const { form, fields } = useReportCreateForm({
    reportType: 'pc',
    schema: pcReportFormSchema,
    create: createPcListing.mutateAsync,
  })
  const memorySize = useController({ control: form.control, name: 'memorySize' })
  const os = useController({ control: form.control, name: 'os' })
  const osVersion = useController({ control: form.control, name: 'osVersion' })

  function applyHardware(preset: PcPreset | null) {
    setSelectedPreset(preset)
    const hardware = preset ?? DEFAULT_PC_HARDWARE
    form.setValue('cpuId', hardware.cpuId)
    form.setValue('gpuId', hardware.gpuId)
    form.setValue('memorySize', hardware.memorySize)
    form.setValue('os', hardware.os)
    form.setValue('osVersion', hardware.osVersion)
  }

  return (
    <ReportCreateForm
      {...fields}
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
                    onChange={field.onChange}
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

export default NewPcListingPage
