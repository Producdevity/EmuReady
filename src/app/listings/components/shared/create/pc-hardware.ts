import { type ReportFormValues } from '@/features/reports/create/shared/report-create-form.schemas'
import { PcOs } from '@orm'

export type PcHardware = Pick<
  ReportFormValues,
  'cpuId' | 'gpuId' | 'memorySize' | 'os' | 'osVersion'
>

export const DEFAULT_PC_HARDWARE: PcHardware = {
  cpuId: '',
  gpuId: null,
  memorySize: 16,
  os: PcOs.WINDOWS,
  osVersion: '',
}

/** The memory field holds text while the reporter types. */
export function isSameHardware(first: PcHardware, second: PcHardware): boolean {
  return (
    first.cpuId === second.cpuId &&
    (first.gpuId ?? null) === (second.gpuId ?? null) &&
    Number(first.memorySize) === Number(second.memorySize) &&
    first.os === second.os &&
    first.osVersion === second.osVersion
  )
}
