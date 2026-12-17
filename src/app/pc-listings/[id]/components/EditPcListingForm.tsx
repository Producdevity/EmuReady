'use client'

import { useMemo } from 'react'
import { Controller, useController, useForm } from 'react-hook-form'
import { EmulatorSettingsFields, FormValidationSummary } from '@/app/listings/components/shared'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { PerformanceSelector } from '@/app/listings/components/shared/selectors/PerformanceSelector'
import { initializeCustomFieldValues } from '@/app/listings/components/shared/utils/form-helpers'
import { PcSystemFields } from '@/app/pc-listings/components/PcSystemFields'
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
  const performanceScalesQuery = api.performanceScales.get.useQuery()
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
  const memorySizeField = useController({ control: form.control, name: 'memorySize' })
  const osField = useController({ control: form.control, name: 'os' })
  const osVersionField = useController({ control: form.control, name: 'osVersion' })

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

      <PcSystemFields
        idPrefix="edit-pc"
        memorySize={memorySizeField}
        os={osField}
        osVersion={osVersionField}
      />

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
