import { RATING_COUNT } from '@/data/ratings'
import { type FilterChange, type OptionFilter } from './report-browse.schemas'
import { type ReportFilters } from './report-filters.schemas'

/** The filters without the choices of one option filter. Device and chip are one filter. */
export function withoutOptions(filters: ReportFilters, filter: OptionFilter): ReportFilters {
  switch (filter) {
    case 'systemIds':
      return { ...filters, systemIds: [] }
    case 'emulatorIds':
      return { ...filters, emulatorIds: [], settings: [] }
    case 'deviceIds':
    case 'socIds':
      return filters.type === 'handheld'
        ? { ...filters, deviceIds: [], socIds: [], sameChip: false }
        : filters
    case 'gpuIds':
      return filters.type === 'pc' ? { ...filters, gpuIds: [] } : filters
    case 'cpuIds':
      return filters.type === 'pc' ? { ...filters, cpuIds: [] } : filters
    case 'os':
      return filters.type === 'pc' ? { ...filters, os: [] } : filters
  }
}

/** The filters after one of the changes offered when they match no report. */
export function applyFilterChange(
  filters: ReportFilters,
  change: FilterChange['change'],
): ReportFilters {
  switch (change) {
    case 'sameChip':
      return filters.type === 'handheld' ? { ...filters, sameChip: true } : filters
    case 'memory':
      return filters.type === 'pc' ? { ...filters, minMemory: null, maxMemory: null } : filters
    case 'minRating':
      return { ...filters, minRating: RATING_COUNT }
    case 'search':
      return { ...filters, search: '' }
    case 'settings':
      return { ...filters, settings: [] }
    case 'onlyMine':
      return { ...filters, onlyMine: false }
    default:
      return withoutOptions(filters, change)
  }
}

/** The changes that would show more than the filters do now. */
export function possibleFilterChanges(filters: ReportFilters): FilterChange['change'][] {
  const hardware: [FilterChange['change'], boolean][] =
    filters.type === 'handheld'
      ? [
          ['deviceIds', filters.deviceIds.length + filters.socIds.length > 0],
          ['sameChip', filters.deviceIds.length > 0 && !filters.sameChip],
        ]
      : [
          ['gpuIds', filters.gpuIds.length > 0],
          ['cpuIds', filters.cpuIds.length > 0],
          ['memory', filters.minMemory !== null || filters.maxMemory !== null],
          ['os', filters.os.length > 0],
        ]
  const shared: [FilterChange['change'], boolean][] = [
    ['systemIds', filters.systemIds.length > 0],
    ['emulatorIds', filters.emulatorIds.length > 0],
    ['settings', filters.settings.length > 0],
    ['minRating', filters.minRating < RATING_COUNT],
    ['search', filters.search !== ''],
    ['onlyMine', filters.onlyMine],
  ]
  return [...hardware, ...shared].flatMap(([change, isPossible]) => (isPossible ? [change] : []))
}

/** Each setting of an emulator counts as one filter. */
export function countActiveFilters(filters: ReportFilters): number {
  const active = possibleFilterChanges(filters).filter((change) => change !== 'sameChip').length
  const hasSameChip = filters.type === 'handheld' && filters.sameChip
  return active + (hasSameChip ? 1 : 0) + Math.max(0, filters.settings.length - 1)
}
