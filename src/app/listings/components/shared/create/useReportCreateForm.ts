'use client'

import { useRef } from 'react'
import { useController, useForm, useWatch } from 'react-hook-form'
import { type z } from 'zod'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { type ReportFormValues } from '@/features/reports/create/shared/report-create-form.schemas'
import { type ReportType } from '@/lib/analytics'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { PcOs } from '@orm'
import { type CustomFieldAnswers } from './report-create.types'
import { type CreatedReport, useReportCreate } from './useReportCreate'

export const DEFAULT_PC_HARDWARE = {
  cpuId: '',
  gpuId: null,
  memorySize: 16,
  os: PcOs.WINDOWS,
  osVersion: '',
}

interface NewReport {
  gameId: string
  customFieldValues?: CustomFieldAnswers
}

interface Params<TReport extends NewReport> {
  reportType: ReportType
  schema: (settings: CustomFieldDefinitionWithOptions[]) => z.ZodType<TReport, ReportFormValues>
  create: (
    report: TReport & { humanVerificationToken: string | undefined },
  ) => Promise<CreatedReport>
}

export function useReportCreateForm<TReport extends NewReport>(params: Params<TReport>) {
  const schemaRef = useRef(params.schema([]))
  const form = useForm<ReportFormValues, unknown, TReport>({
    resolver: (values, context, options) =>
      reportFormResolver(schemaRef.current)(values, context, options),
    defaultValues: {
      ...DEFAULT_PC_HARDWARE,
      gameId: '',
      deviceId: '',
      emulatorId: '',
      performanceId: undefined,
      notes: '',
      customFieldValues: [],
    },
  })
  const control = form.control
  const errors = form.formState.errors
  const emulatorId = useWatch({ control, name: 'emulatorId' })
  const answers = useWatch({ control, name: 'customFieldValues' })

  const report = useReportCreate({
    reportType: params.reportType,
    emulatorId,
    answers: answers ?? undefined,
    answersDirty: Boolean(form.formState.dirtyFields.customFieldValues),
    onFieldsChange: (fields) => {
      schemaRef.current = params.schema(fields)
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

  return {
    form,
    fields: {
      report,
      control,
      errors,
      game: useController({ control, name: 'gameId' }),
      emulator: useController({ control, name: 'emulatorId' }),
      notes: useController({ control, name: 'notes' }),
      isSubmitting: form.formState.isSubmitting,
      onSubmit: form.handleSubmit(
        (data) =>
          report.submit(data, (humanVerificationToken) =>
            params.create({ ...data, humanVerificationToken }),
          ),
        report.analytics.trackValidationError,
      ),
    },
  }
}
