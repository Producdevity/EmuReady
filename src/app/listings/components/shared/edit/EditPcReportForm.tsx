'use client'

import { useMemo } from 'react'
import { useController, useForm } from 'react-hook-form'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { initializeCustomFieldValues } from '@/app/listings/components/shared/utils/form-helpers'
import { PcSystemFields } from '@/app/pc-listings/components/PcSystemFields'
import { UpdatePcReportSchema } from '@/features/reports/edit/shared/report-edit.schemas'
import { PcMemoryFieldSchema } from '@/features/reports/shared/report-input.schemas'
import { type RouterInput, type RouterOutput } from '@/types/trpc'
import { createCustomFieldValuesSchema } from '@/utils/custom-field-validation'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { ReportEditForm } from './ReportEditForm'

interface Props {
  report: RouterOutput['pcListings']['getForUserEdit']
  isSaving: boolean
  onSave: (values: RouterInput['pcListings']['update']) => void
  onCancel: () => void
}

export function EditPcReportForm(props: Props) {
  const report = props.report
  const settings = report.emulator.customFieldDefinitions
  const schema = useMemo(
    () =>
      UpdatePcReportSchema.extend({
        memorySize: PcMemoryFieldSchema,
        customFieldValues: createCustomFieldValuesSchema(settings),
      }),
    [settings],
  )
  const form = useForm({
    resolver: reportFormResolver(schema),
    defaultValues: {
      id: report.id,
      performanceId: report.performanceId,
      memorySize: report.memorySize,
      os: report.os,
      osVersion: report.osVersion,
      notes: report.notes ?? '',
      customFieldValues: initializeCustomFieldValues(report.customFieldValues, settings),
    },
  })
  const notes = useController({ control: form.control, name: 'notes' })
  const memorySize = useController({ control: form.control, name: 'memorySize' })
  const os = useController({ control: form.control, name: 'os' })
  const osVersion = useController({ control: form.control, name: 'osVersion' })

  return (
    <ReportEditForm
      details={{
        Game: report.game.title,
        System: report.game.system.name,
        CPU: brandedName(report.cpu),
        GPU: graphicsLabel(report.gpu),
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
      hardware={
        <PcSystemFields idPrefix="edit-pc" memorySize={memorySize} os={os} osVersion={osVersion} />
      }
      isSaving={props.isSaving}
      onSubmit={form.handleSubmit((values) => props.onSave(values))}
      onCancel={props.onCancel}
    />
  )
}
