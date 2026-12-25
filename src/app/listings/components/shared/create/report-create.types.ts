import { type UseFormReturn } from 'react-hook-form'
import {
  type NewHandheldReport,
  type NewPcReport,
  type ReportFormValues,
} from '@/features/reports/create/shared/report-create-form.schemas'

export type CustomFieldAnswers = { customFieldDefinitionId: string; value?: unknown }[]

export type NewReportForm = UseFormReturn<
  ReportFormValues,
  unknown,
  NewHandheldReport | NewPcReport
>
