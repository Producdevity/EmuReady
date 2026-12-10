import {
  getEmulatorNames,
  getPerformanceLabels,
  getSelectedOptionNames,
  getSystemNames,
} from '@/app/listings/shared/utils/selectedLabels'
import { type Option } from '@/components/ui/form/async-multi-select/AsyncMultiSelect'
import { filterAnalytics } from '@/lib/analytics/filterAnalytics'

interface Options {
  systems: { id: string; name: string }[]
  emulators: { id: string; name: string }[]
  performanceScales: { id: number; label: string }[]
  onSystemChange: (values: string[]) => void
  onDeviceChange: (values: string[]) => void
  onSocChange: (values: string[]) => void
  onEmulatorChange: (values: string[]) => void
  onPerformanceChange: (values: number[]) => void
  onClearAll: () => void
}

/** Handheld filter controller: applies a change, then sends `filter_change` once. */
export function createListingsFilterHandlers(options: Options) {
  return {
    handleSystemChange(values: string[]) {
      options.onSystemChange(values)
      filterAnalytics.select('handheld', 'system', getSystemNames(options.systems, values))
    },
    handleDeviceChange(values: string[], selectedOptions: Option[]) {
      options.onDeviceChange(values)
      filterAnalytics.select('handheld', 'device', getSelectedOptionNames(selectedOptions, values))
    },
    handleSocChange(values: string[], selectedOptions: Option[]) {
      options.onSocChange(values)
      filterAnalytics.select('handheld', 'soc', getSelectedOptionNames(selectedOptions, values))
    },
    handleClearDeviceFilter() {
      options.onDeviceChange([])
      filterAnalytics.select('handheld', 'device', [])
    },
    handleClearSocFilter() {
      options.onSocChange([])
      filterAnalytics.select('handheld', 'soc', [])
    },
    handleEmulatorChange(values: string[]) {
      options.onEmulatorChange(values)
      filterAnalytics.select('handheld', 'emulator', getEmulatorNames(options.emulators, values))
    },
    handlePerformanceChange(values: string[]) {
      const numericValues = values.map(Number)
      options.onPerformanceChange(numericValues)
      const labels = getPerformanceLabels(options.performanceScales, numericValues)
      filterAnalytics.select('handheld', 'performance', labels)
    },
    handleClearAll() {
      options.onClearAll()
      filterAnalytics.clearAll('handheld')
    },
  }
}
