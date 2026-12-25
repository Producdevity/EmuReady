'use client'

import { type ComponentProps, useMemo } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { initializeCustomFieldValues } from '@/app/listings/components/shared/utils/form-helpers'
import {
  type ReportEditAccess,
  UpdateHandheldReportSchema,
} from '@/features/reports/edit/shared/report-edit.schemas'
import { type RouterInput, type RouterOutput } from '@/types/trpc'
import { createCustomFieldValuesSchema } from '@/utils/custom-field-validation'
import { brandedName } from '@/utils/hardware-label'
import { EditReportForm } from './EditReportForm'

interface Props {
  report: RouterOutput['listings']['getForUserEdit']
  game: ComponentProps<typeof EditReportForm>['game']
  access: ReportEditAccess
  isSaving: boolean
  onSave: (values: RouterInput['listings']['update']) => void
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
    shouldFocusError: false,
    defaultValues: {
      id: report.id,
      performanceId: report.performanceId,
      notes: report.notes ?? '',
      customFieldValues: initializeCustomFieldValues(report.customFieldValues, settings),
    },
  })

  return (
    <FormProvider {...form}>
      <EditReportForm
        reportType="handheld"
        report={report}
        game={props.game}
        hardware={[{ label: 'Device', value: brandedName(report.device) }]}
        access={props.access}
        isSaving={props.isSaving}
        onSubmit={form.handleSubmit((values) => props.onSave(values))}
      />
    </FormProvider>
  )
}
