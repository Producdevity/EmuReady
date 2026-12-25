import * as z from 'zod'
import {
  HandheldHardwareFields,
  PcHardwareFields,
  ReportResultFields,
} from '@/features/reports/shared/report-input.schemas'
import { ApprovalStatus } from '@orm'

const AdminEditFields = {
  id: z.uuid(),
  gameId: z.uuid(),
  emulatorId: z.uuid(),
  ...ReportResultFields,
  notes: z.string().nullish(),
  status: z.enum(ApprovalStatus),
}

export const UpdateHandheldReportAdminSchema = z.object({
  ...AdminEditFields,
  ...HandheldHardwareFields,
})

export const UpdatePcReportAdminSchema = z.object({
  ...AdminEditFields,
  ...PcHardwareFields,
  /** The form always sends the whole report, so a missing GPU clears the saved one. */
  gpuId: PcHardwareFields.gpuId.transform((gpuId) => gpuId ?? null),
})
