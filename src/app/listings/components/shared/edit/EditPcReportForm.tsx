'use client'

import { type ComponentProps, useMemo } from 'react'
import { FormProvider, useController, useForm } from 'react-hook-form'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { initializeCustomFieldValues } from '@/app/listings/components/shared/utils/form-helpers'
import { PcSystemFields } from '@/app/pc-listings/components/PcSystemFields'
import {
  type ReportEditAccess,
  UpdatePcReportSchema,
} from '@/features/reports/edit/shared/report-edit.schemas'
import { PcMemoryFieldSchema } from '@/features/reports/shared/report-input.schemas'
import { type RouterInput, type RouterOutput } from '@/types/trpc'
import { createCustomFieldValuesSchema } from '@/utils/custom-field-validation'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { EditReportForm } from './EditReportForm'

interface Props {
  report: RouterOutput['pcListings']['getForUserEdit']
  game: ComponentProps<typeof EditReportForm>['game']
  access: ReportEditAccess
  isSaving: boolean
  onSave: (values: RouterInput['pcListings']['update']) => void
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
    shouldFocusError: false,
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
  const memorySize = useController({ control: form.control, name: 'memorySize' })
  const os = useController({ control: form.control, name: 'os' })
  const osVersion = useController({ control: form.control, name: 'osVersion' })

  return (
    <FormProvider {...form}>
      <EditReportForm
        reportType="pc"
        report={report}
        game={props.game}
        hardware={[
          { label: 'Processor', value: brandedName(report.cpu) },
          { label: 'Graphics card', value: graphicsLabel(report.gpu) },
        ]}
        hardwareFields={<PcSystemFields memorySize={memorySize} os={os} osVersion={osVersion} />}
        access={props.access}
        isSaving={props.isSaving}
        onSubmit={form.handleSubmit((values) => props.onSave(values))}
      />
    </FormProvider>
  )
}
