import {
  type HandheldFilters,
  type ReportFilters,
} from '@/features/reports/browse/shared/report-filters.schemas'

export interface MyHardware {
  deviceIds: string[]
  gpuIds: string[]
}

export function isMyHardwareOn(filters: ReportFilters, mine: MyHardware): boolean {
  const [own, chosen] =
    filters.type === 'handheld'
      ? [mine.deviceIds, filters.deviceIds]
      : [mine.gpuIds, filters.gpuIds]
  return own.length > 0 && own.every((id) => chosen.includes(id))
}

/** Turning it on replaces the chosen hardware, turning it off removes only the own hardware. */
export function toggleMyHardware(filters: ReportFilters, mine: MyHardware): ReportFilters {
  const isOn = isMyHardwareOn(filters, mine)
  if (filters.type === 'pc') {
    const gpuIds = isOn ? without(filters.gpuIds, mine.gpuIds) : mine.gpuIds
    return { ...filters, gpuIds }
  }
  const deviceIds = isOn ? without(filters.deviceIds, mine.deviceIds) : mine.deviceIds
  return {
    ...filters,
    deviceIds,
    socIds: isOn ? filters.socIds : [],
    sameChip: filters.sameChip && deviceIds.length > 0,
  }
}

export function replaceMyDevices(
  filters: HandheldFilters,
  before: string[],
  after: string[],
): HandheldFilters {
  const others = without(filters.deviceIds, [...before, ...after])
  const deviceIds = [...after, ...others]
  return { ...filters, deviceIds, sameChip: filters.sameChip && deviceIds.length > 0 }
}

function without(ids: string[], removed: string[]): string[] {
  return ids.filter((id) => !removed.includes(id))
}
