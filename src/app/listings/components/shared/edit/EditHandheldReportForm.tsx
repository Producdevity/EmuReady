'use client'

import { useMemo } from 'react'
import { useController, useForm } from 'react-hook-form'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { initializeCustomFieldValues } from '@/app/listings/components/shared/utils/form-helpers'
import { UpdateHandheldReportSchema } from '@/features/reports/edit/shared/report-edit.schemas'
import { type RouterInput, type RouterOutput } from '@/types/trpc'
import { createCustomFieldValuesSchema } from '@/utils/custom-field-validation'
import { brandedName } from '@/utils/hardware-label'
import { ReportEditForm } from './ReportEditForm'

interface Props {
  report: RouterOutput['listings']['getForUserEdit']
  isSaving: boolean
  onSave: (values: RouterInput['listings']['update']) => void
  onCancel: () => void
}

export function EditHandheldReportForm(props: Props) {
  const report = props.report
  const settings = report.emulator.customFieldDefinitions
  const schema = useMemo(
    () =>
      UpdateHandheldReportSchema.extend({
        customFieldValues: createCustomFieldValuesSchema(settings),
      }),
    [settings],
  )
  const form = useForm({
    resolver: reportFormResolver(schema),
    defaultValues: {
      id: report.id,
      performanceId: report.performanceId,
      notes: report.notes ?? '',
      customFieldValues: initializeCustomFieldValues(report.customFieldValues, settings),
    },
  })
  const notes = useController({ control: form.control, name: 'notes' })

  return (
    <ReportEditForm
      details={{
        Game: report.game.title,
        System: report.game.system.name,
        Device: brandedName(report.device),
        Emulator: report.emulator.name,
      }}
      settings={settings}
      control={form.control}
      errors={form.formState.errors}
      performanceName="performanceId"
      performanceError={form.formState.errors.performanceId?.message}
      answerName={(index) => `customFieldValues.${index}.value` as const}
      answerError={(index) => form.formState.errors.customFieldValues?.[index]?.value?.message}
      notes={notes}
      isSaving={props.isSaving}
      onSubmit={form.handleSubmit((values) => props.onSave(values))}
      onCancel={props.onCancel}
    />
  )
}
