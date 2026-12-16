'use client'

import { useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { EmulatorSettingsFields, FormValidationSummary } from '@/app/listings/components/shared'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { PerformanceSelector } from '@/app/listings/components/shared/selectors/PerformanceSelector'
import { initializeCustomFieldValues } from '@/app/listings/components/shared/utils/form-helpers'
import { Input, Select } from '@/components/ui'
import { PC_OS_OPTIONS } from '@/data/pc-os'
import { ReportEditActions } from '@/features/reports/edit/client/ReportEditActions'
import { ReportEditDetails } from '@/features/reports/edit/client/ReportEditDetails'
import { api } from '@/lib/api'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import { UpdatePcListingUserSchema } from '@/schemas/pcListing'
import { type RouterInput, type RouterOutput } from '@/types/trpc'
import { createCustomFieldValuesSchema } from '@/utils/custom-field-validation'

type Values = RouterInput['pcListings']['update']

interface Props {
  pcListing: RouterOutput['pcListings']['getForUserEdit']
  isSaving: boolean
  onSave: (values: Values) => void
  onCancel: () => void
}

export function EditPcListingForm(props: Props) {
  const settings = props.pcListing.emulator.customFieldDefinitions
  const performanceScalesQuery = api.listings.performanceScales.useQuery()
  const schema = useMemo(
    () =>
      UpdatePcListingUserSchema.extend({
        customFieldValues: createCustomFieldValuesSchema(settings),
      }),
    [settings],
  )

  const form = useForm({
    resolver: reportFormResolver(schema),
    defaultValues: {
      id: props.pcListing.id,
      performanceId: props.pcListing.performanceId,
      memorySize: props.pcListing.memorySize,
      os: props.pcListing.os,
      osVersion: props.pcListing.osVersion,
      notes: props.pcListing.notes ?? '',
      customFieldValues: initializeCustomFieldValues(props.pcListing.customFieldValues, settings),
    },
  })
  const errors = form.formState.errors

  return (
    <form onSubmit={form.handleSubmit((values) => props.onSave(values))} className="space-y-6">
      <ReportEditDetails
        details={{
          Game: props.pcListing.game.title,
          System: props.pcListing.game.system.name,
          CPU: `${props.pcListing.cpu.brand.name} ${props.pcListing.cpu.modelName}`,
          GPU: props.pcListing.gpu
            ? `${props.pcListing.gpu.brand.name} ${props.pcListing.gpu.modelName}`
            : 'Integrated Graphics',
          Emulator: props.pcListing.emulator.name,
        }}
      />

      <PerformanceSelector
        control={form.control}
        name="performanceId"
        performanceScalesData={performanceScalesQuery.data}
        errorMessage={errors.performanceId?.message}
      />

      <div>
        <label
          htmlFor="edit-pc-memory"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
        >
          Memory Size (GB) *
        </label>
        <Controller
          name="memorySize"
          control={form.control}
          render={({ field }) => (
            <Input
              id="edit-pc-memory"
              type="number"
              min="1"
              max="256"
              {...field}
              className="w-full"
              placeholder="Enter memory size in GB"
            />
          )}
        />
        {errors.memorySize && (
          <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.memorySize.message}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="edit-pc-os"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
        >
          Operating System *
        </label>
        <Controller
          name="os"
          control={form.control}
          render={({ field }) => (
            <Select
              id="edit-pc-os"
              label="Operating System"
              hideLabel
              options={PC_OS_OPTIONS}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        {errors.os && (
          <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.os.message}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="edit-pc-os-version"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
        >
          OS Version *
        </label>
        <Controller
          name="osVersion"
          control={form.control}
          render={({ field }) => (
            <Input
              id="edit-pc-os-version"
              {...field}
              className="w-full"
              placeholder="e.g., Windows 11 22H2, Ubuntu 22.04, macOS 13.0"
            />
          )}
        />
        {errors.osVersion && (
          <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.osVersion.message}</p>
        )}
      </div>

      <EmulatorSettingsFields fields={settings} control={form.control} errors={errors} />

      <Controller
        name="notes"
        control={form.control}
        render={({ field }) => (
          <MarkdownEditor
            {...field}
            placeholder="Describe how the game runs..."
            rows={4}
            label="Notes (Optional)"
            maxLength={5000}
            id="notes"
            error={errors.notes?.message}
          />
        )}
      />

      <FormValidationSummary errors={errors} customFieldDefinitions={settings} />

      <ReportEditActions isSaving={props.isSaving} onCancel={props.onCancel} />
    </form>
  )
}
