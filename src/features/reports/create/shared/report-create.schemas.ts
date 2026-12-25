import * as z from 'zod'
import {
  HandheldHardwareFields,
  PcHardwareFields,
  ReportResultFields,
} from '@/features/reports/shared/report-input.schemas'

const NewReportFields = {
  gameId: z.uuid(),
  emulatorId: z.uuid(),
  ...ReportResultFields,
}

export const CreateHandheldReportSchema = z.object({
  ...NewReportFields,
  ...HandheldHardwareFields,
})

export const CreatePcReportSchema = z.object({ ...NewReportFields, ...PcHardwareFields })
