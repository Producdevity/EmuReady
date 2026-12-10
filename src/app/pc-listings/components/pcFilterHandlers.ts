import {
  getEmulatorNames,
  getPerformanceLabels,
  getSystemNames,
} from '@/app/listings/shared/utils/selectedLabels'
import { type Option } from '@/components/ui/form/async-multi-select/AsyncMultiSelect'
import { filterAnalytics } from '@/lib/analytics/filterAnalytics'

interface Options {
  systems: { id: string; name: string }[]
  emulators: { id: string; name: string }[]
  performanceScales: { id: number; label: string }[]
  onSystemChange: (values: string[]) => void
  onCpuChange: (values: string[]) => void
  onGpuChange: (values: string[]) => void
  onEmulatorChange: (values: string[]) => void
  onPerformanceChange: (values: number[]) => void
  onClearAll?: () => void
}

/** PC filter controller: applies a change, then sends `filter_change` once. */
export function createPcFilterHandlers(options: Options) {
  return {
    handleSystemChange(values: string[]) {
      options.onSystemChange(values)
      filterAnalytics.select('pc', 'system', getSystemNames(options.systems, values))
    },
    handleCpuChange(values: string[], selectedOptions: Option[]) {
      options.onCpuChange(values)
      filterAnalytics.select(
        'pc',
        'cpu',
        selectedOptions.map((option) => option.name),
      )
    },
    handleGpuChange(values: string[], selectedOptions: Option[]) {
      options.onGpuChange(values)
      filterAnalytics.select(
        'pc',
        'gpu',
        selectedOptions.map((option) => option.name),
      )
    },
    handleEmulatorChange(values: string[]) {
      options.onEmulatorChange(values)
      filterAnalytics.select('pc', 'emulator', getEmulatorNames(options.emulators, values))
    },
    handlePerformanceChange(values: string[]) {
      const numericValues = values.map(Number)
      options.onPerformanceChange(numericValues)
      const labels = getPerformanceLabels(options.performanceScales, numericValues)
      filterAnalytics.select('pc', 'performance', labels)
    },
    handleClearAll() {
      options.onClearAll?.()
      filterAnalytics.clearAll('pc')
    },
  }
}
