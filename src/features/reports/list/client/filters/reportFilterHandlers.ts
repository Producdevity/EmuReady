import { type ReportType } from '@/lib/analytics/events'
import { filterAnalytics } from '@/lib/analytics/filterAnalytics'
import { type FilterOption, type PerformanceOption } from './report-filters.types'
import {
  getEmulatorNames,
  getPerformanceLabels,
  getSelectedOptionNames,
  getSystemNames,
} from './selectedLabels'

interface Options {
  reportType: ReportType
  systems: FilterOption[]
  emulators: FilterOption[]
  performanceScales: PerformanceOption[]
  onSystemChange: (values: string[]) => void
  onEmulatorChange: (values: string[]) => void
  onPerformanceChange: (values: number[]) => void
  onClearAll: () => void
}

/** Applies a shared filter change, then sends `filter_change` once. */
export function createReportFilterHandlers(options: Options) {
  return {
    handleSystemChange: (values: string[]) => {
      options.onSystemChange(values)
      filterAnalytics.select(options.reportType, 'system', getSystemNames(options.systems, values))
    },
    handleEmulatorChange: (values: string[]) => {
      options.onEmulatorChange(values)
      filterAnalytics.select(
        options.reportType,
        'emulator',
        getEmulatorNames(options.emulators, values),
      )
    },
    handlePerformanceChange: (values: string[]) => {
      const ids = values.map(Number)
      options.onPerformanceChange(ids)
      filterAnalytics.select(
        options.reportType,
        'performance',
        getPerformanceLabels(options.performanceScales, ids),
      )
    },
    handleClearAll: () => {
      options.onClearAll()
      filterAnalytics.clearAll(options.reportType)
    },
  }
}

type HardwareFilterName = 'device' | 'soc' | 'cpu' | 'gpu' | 'os'

/** Applies a hardware picker change, then sends `filter_change` once with the chosen names. */
export function createHardwareFilterHandler(
  reportType: ReportType,
  filterName: HardwareFilterName,
  apply: (values: string[]) => void,
) {
  return (values: string[], selectedOptions: FilterOption[]) => {
    apply(values)
    filterAnalytics.select(reportType, filterName, getSelectedOptionNames(selectedOptions, values))
  }
}
