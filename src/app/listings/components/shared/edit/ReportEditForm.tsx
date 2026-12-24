'use client'

import { type ReactNode, type SubmitEventHandler } from 'react'
import { type Control, type FieldErrors, type FieldPath, type FieldValues } from 'react-hook-form'
import { EmulatorSettingsFields, FormValidationSummary } from '@/app/listings/components/shared'
import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { PerformanceSelector } from '@/app/listings/components/shared/selectors/PerformanceSelector'
import { ReportEditActions } from '@/features/reports/edit/client/ReportEditActions'
import { ReportEditDetails } from '@/features/reports/edit/client/ReportEditDetails'
import { api } from '@/lib/api'
import { MarkdownEditor } from '@/lib/dynamic-imports'

interface Props<TValues extends FieldValues> {
  details: Record<string, string>
  settings: Parameters<typeof EmulatorSettingsFields>[0]['fields'] &
    Parameters<typeof FormValidationSummary>[0]['customFieldDefinitions']
  control: Control<TValues>
  errors: FieldErrors<TValues>
  performanceName: FieldPath<TValues>
  performanceError: string | undefined
  answerName: (index: number) => FieldPath<TValues>
  answerError: (index: number) => string | undefined
  notes: FieldBinding<string | null | undefined>
  hardware?: ReactNode
  isSaving: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
  onCancel: () => void
}

export function ReportEditForm<TValues extends FieldValues>(props: Props<TValues>) {
  const performanceScalesQuery = api.performanceScales.get.useQuery()

  return (
    <form onSubmit={props.onSubmit} className="space-y-6">
      <ReportEditDetails details={props.details} />

      <PerformanceSelector
        control={props.control}
        name={props.performanceName}
        performanceScalesData={performanceScalesQuery.data}
        errorMessage={props.performanceError}
      />

      {props.hardware}

      <EmulatorSettingsFields
        fields={props.settings}
        control={props.control}
        answerName={props.answerName}
        answerError={props.answerError}
      />

      <MarkdownEditor
        {...props.notes.field}
        value={props.notes.field.value ?? ''}
        placeholder="Describe how the game runs..."
        rows={4}
        label="Notes (Optional)"
        maxLength={5000}
        id="notes"
        error={props.notes.fieldState.error?.message}
      />

      <FormValidationSummary errors={props.errors} customFieldDefinitions={props.settings} />

      <ReportEditActions isSaving={props.isSaving} onCancel={props.onCancel} />
    </form>
  )
}
