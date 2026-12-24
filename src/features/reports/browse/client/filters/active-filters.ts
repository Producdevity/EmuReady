import { chosenIds, withOptions, withSetting } from '@/features/reports/browse/shared/filter-edits'
import {
  type OptionFilter,
  type SelectedOptions,
} from '@/features/reports/browse/shared/report-browse.schemas'
import { type ReportFilters } from '@/features/reports/browse/shared/report-filters.schemas'
import { memoryText } from './filter-text'
import { OPTION_FILTER_TEXT } from './option-filters'
import { type FilterEvent } from './useReportFilters'

export interface ActiveValue {
  id: string
  label: string
  /** The filters without this value, and what the filter still has then. */
  filtersWithout: ReportFilters
  eventWithout?: FilterEvent
}

/** Reports have one of the values of every group. */
export interface ActiveGroup {
  id: string
  /** Names the group where its values alone say too little. */
  name?: string
  values: ActiveValue[]
}

const OPTION_GROUPS: { id: string; filters: OptionFilter[] }[] = [
  { id: 'hardware', filters: ['deviceIds', 'socIds'] },
  { id: 'gpuIds', filters: ['gpuIds'] },
  { id: 'cpuIds', filters: ['cpuIds'] },
  { id: 'os', filters: ['os'] },
  { id: 'systemIds', filters: ['systemIds'] },
  { id: 'emulatorIds', filters: ['emulatorIds'] },
]

/**
 * The chosen hardware, systems, emulators, settings and memory with their names. Values whose name
 * is not loaded yet are left out.
 */
export function getActiveGroups(
  filters: ReportFilters,
  selected: SelectedOptions | null,
): ActiveGroup[] {
  const groups = [
    ...OPTION_GROUPS.map((group) => ({
      id: group.id,
      values: group.filters.flatMap((filter) => optionValues(filters, filter, selected)),
    })),
    ...settingGroups(filters, selected),
    { id: 'memory', name: 'Memory', values: memoryValues(filters) },
  ]
  return groups.filter((group) => group.values.length > 0)
}

function optionValues(
  filters: ReportFilters,
  filter: OptionFilter,
  selected: SelectedOptions | null,
): ActiveValue[] {
  const ids = chosenIds(filters, filter)
  const named = (selected?.options[filter] ?? []).filter((option) => ids.includes(option.id))
  const values = named.map((option) => ({
    id: option.id,
    label: option.name,
    filtersWithout: withOptions(
      filters,
      filter,
      ids.filter((id) => id !== option.id),
    ),
    eventWithout: {
      name: OPTION_FILTER_TEXT[filter].event,
      labels: named.filter(({ id }) => id !== option.id).map(({ name }) => name),
    },
  }))
  if (filter !== 'deviceIds' || filters.type !== 'handheld' || !filters.sameChip) return values
  const sameChip: ActiveValue = {
    id: 'sameChip',
    label: 'the same chip',
    filtersWithout: { ...filters, sameChip: false },
    eventWithout: { name: 'same_chip', labels: [] },
  }
  return [...values, sameChip]
}

function settingGroups(filters: ReportFilters, selected: SelectedOptions | null): ActiveGroup[] {
  return filters.settings.flatMap((setting) => {
    const field = selected?.settings.find(({ fieldId }) => fieldId === setting.fieldId)
    if (!field) return []
    const chosen = field.values.filter(({ key }) => setting.values.includes(key))
    const values = chosen.map((value) => ({
      id: value.key,
      label: value.label,
      filtersWithout: withSetting(
        filters,
        setting.fieldId,
        setting.values.filter((key) => key !== value.key),
      ),
      eventWithout: {
        name: 'emulator_settings' as const,
        labels: chosen
          .filter(({ key }) => key !== value.key)
          .map(({ label }) => `${field.label}: ${label}`),
      },
    }))
    return [{ id: setting.fieldId, name: field.label, values }]
  })
}

function memoryValues(filters: ReportFilters): ActiveValue[] {
  const label = filters.type === 'pc' ? memoryText(filters) : null
  if (label === null || filters.type !== 'pc') return []
  return [
    {
      id: 'memory',
      label,
      filtersWithout: { ...filters, minMemory: null, maxMemory: null },
      eventWithout: { name: 'memory', labels: [] },
    },
  ]
}
