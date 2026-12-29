import { REPORT_KINDS } from '@/data/report-kinds'
import { type ListingType } from '@/schemas/common'

export const REPORT_FILTERS = {
  system: 'systemIds',
  emulator: 'emulatorIds',
  performance: 'performanceIds',
  device: 'deviceIds',
  cpu: 'cpuIds',
  gpu: 'gpuIds',
} as const

export function filteredReportsHref(
  kind: ListingType,
  filter: keyof typeof REPORT_FILTERS,
  value: string | number,
) {
  return `${REPORT_KINDS[kind].path}?${REPORT_FILTERS[filter]}=${encodeURIComponent(value)}`
}
