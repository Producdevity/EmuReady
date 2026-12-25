import { keepPreviousData } from '@tanstack/react-query'
import { RATING_COUNT } from '@/data/ratings'
import {
  type ReportFilters,
  type SettingFilter,
} from '@/features/reports/browse/shared/report-filters.schemas'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'

type SelectedOptions = RouterOutput['reportBrowse']['selected']

/** Leaves out what has no name to look up, so typing or a new rating asks nothing. */
function namedFilters(filters: ReportFilters): ReportFilters {
  const plain = { search: '', minRating: RATING_COUNT, onlyMine: false }
  return filters.type === 'handheld'
    ? { ...filters, ...plain, sameChip: false }
    : { ...filters, ...plain, minMemory: null, maxMemory: null }
}

function hasNamedOptions(filters: ReportFilters): boolean {
  const hardware =
    filters.type === 'handheld'
      ? [filters.deviceIds, filters.socIds]
      : [filters.gpuIds, filters.cpuIds]
  return [...hardware, filters.systemIds, filters.emulatorIds].some((ids) => ids.length > 0)
}

/** The names of the chosen options, and the filters without IDs that name nothing. */
export function useSelectedOptions(filters: ReportFilters, isReady: boolean) {
  const hasNames = hasNamedOptions(filters)
  const query = api.reportBrowse.selected.useQuery(
    { filters: namedFilters(filters) },
    { enabled: isReady && hasNames, placeholderData: keepPreviousData },
  )
  if (!hasNames) return { selected: null, isPending: false, known: null }

  const isCurrent = query.isSuccess && !query.isPlaceholderData

  return {
    selected: query.data ?? null,
    isPending: query.isPending || query.isPlaceholderData,
    known: isCurrent ? withKnownOptions(filters, query.data) : null,
  }
}

function withKnownOptions(filters: ReportFilters, selected: SelectedOptions): ReportFilters {
  const { options } = selected
  function known<Id extends string>(ids: Id[], named: { id: string }[] | undefined): Id[] {
    return ids.filter((id) => named?.some((option) => option.id === id))
  }

  const shared = {
    systemIds: known(filters.systemIds, options.systemIds),
    emulatorIds: known(filters.emulatorIds, options.emulatorIds),
    settings: filters.settings.flatMap((setting) => knownSetting(setting, selected)),
  }
  if (filters.type === 'pc') {
    return {
      ...filters,
      ...shared,
      gpuIds: known(filters.gpuIds, options.gpuIds),
      cpuIds: known(filters.cpuIds, options.cpuIds),
    }
  }
  const deviceIds = known(filters.deviceIds, options.deviceIds)
  return {
    ...filters,
    ...shared,
    deviceIds,
    socIds: known(filters.socIds, options.socIds),
    sameChip: filters.sameChip && deviceIds.length > 0,
  }
}

function knownSetting(setting: SettingFilter, selected: SelectedOptions): SettingFilter[] {
  const named = selected.settings.find((field) => field.fieldId === setting.fieldId)
  const values = setting.values.filter((key) => named?.values.some((value) => value.key === key))
  return values.length > 0 ? [{ ...setting, values }] : []
}
