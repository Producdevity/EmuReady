'use client'

import { useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { EmulatorSettingsFields, FormValidationSummary } from '@/app/listings/components/shared'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { PerformanceSelector } from '@/app/listings/components/shared/selectors/PerformanceSelector'
import { initializeCustomFieldValues } from '@/app/listings/components/shared/utils/form-helpers'
import { ReportEditActions } from '@/features/reports/edit/client/ReportEditActions'
import { ReportEditDetails } from '@/features/reports/edit/client/ReportEditDetails'
import { api } from '@/lib/api'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import { UpdateListingUserSchema } from '@/schemas/listing'
import { type RouterInput, type RouterOutput } from '@/types/trpc'
import { createCustomFieldValuesSchema } from '@/utils/custom-field-validation'

type Values = RouterInput['listings']['update']

interface Props {
  listing: RouterOutput['listings']['getForUserEdit']
  isSaving: boolean
  onSave: (values: Values) => void
  onCancel: () => void
}

export function EditListingForm(props: Props) {
  const settings = props.listing.emulator.customFieldDefinitions
  const performanceScalesQuery = api.performanceScales.get.useQuery()
  const schema = useMemo(
    () =>
      UpdateListingUserSchema.extend({
        customFieldValues: createCustomFieldValuesSchema(settings),
      }),
    [settings],
  )

  const form = useForm({
    resolver: reportFormResolver(schema),
    defaultValues: {
      id: props.listing.id,
      performanceId: props.listing.performanceId,
      notes: props.listing.notes ?? '',
      customFieldValues: initializeCustomFieldValues(props.listing.customFieldValues, settings),
    },
  })
  const errors = form.formState.errors

  return (
    <form onSubmit={form.handleSubmit((values) => props.onSave(values))} className="space-y-6">
      <ReportEditDetails
        details={{
          Game: props.listing.game.title,
          System: props.listing.game.system.name,
          Device: `${props.listing.device.brand.name} ${props.listing.device.modelName}`,
          Emulator: props.listing.emulator.name,
        }}
      />

      <PerformanceSelector
        control={form.control}
        name="performanceId"
        performanceScalesData={performanceScalesQuery.data}
        errorMessage={errors.performanceId?.message}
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
